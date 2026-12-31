package expo.modules.specular

import android.animation.ValueAnimator
import android.annotation.SuppressLint
import android.content.Context
import android.graphics.Color
import android.net.Uri
import android.opengl.Matrix
import android.os.Build
import android.view.Choreographer
import android.view.MotionEvent
import android.view.Surface
import android.view.TextureView
import android.view.VelocityTracker
import android.view.View.MeasureSpec
import android.view.ViewConfiguration
import com.facebook.react.uimanager.events.NativeGestureUtil
import com.google.android.filament.Box
import com.google.android.filament.Camera
import com.google.android.filament.Colors
import com.google.android.filament.EntityManager
import com.google.android.filament.MaterialInstance
import com.google.android.filament.Renderer
import com.google.android.filament.SwapChain
import com.google.android.filament.Texture
import com.google.android.filament.TextureSampler
import com.google.android.filament.View
import com.google.android.filament.Viewport
import com.google.android.filament.android.UiHelper
import com.google.android.filament.gltfio.FilamentAsset
import com.google.android.filament.gltfio.ResourceLoader
import expo.modules.kotlin.AppContext
import expo.modules.kotlin.viewevent.EventDispatcher
import expo.modules.kotlin.views.ExpoView
import expo.modules.specular.core.CameraRig
import expo.modules.specular.core.ModelTransform
import expo.modules.specular.core.MotionController
import expo.modules.specular.core.MotionMode
import java.io.File
import java.nio.ByteBuffer
import kotlin.concurrent.thread
import kotlin.math.PI
import kotlin.math.abs
import kotlin.math.cos
import kotlin.math.max
import kotlin.math.sin

@SuppressLint("ViewConstructor")
class SpecularView(context: Context, appContext: AppContext) :
  ExpoView(context, appContext),
  Choreographer.FrameCallback,
  UiHelper.RendererCallback {
  /** A label that is on the model, and what that part looked like before. */
  private class DrawnLabel(
    val label: Label,
    val entity: Int = 0,
    val original: MaterialInstance? = null,
    val material: MaterialInstance? = null,
    val texture: Texture? = null
  )

  private val onLoad by EventDispatcher()
  private val onError by EventDispatcher()
  private val onTransitionEnd by EventDispatcher()

  var modelUri: String? = null

  /** By the name of the part of the model they go on. */
  var labels = emptyMap<String, Label>()
  var mode = MotionMode.IDLE
  var spinSpeed = PI / 2
  var fill = 0.8
  var gestureEnabled = true
  var staysPut = false

  /** Applied on top of what the mode does. */
  var modelTransform = emptyList<Map<String, Any?>>()
    set(value) {
      field = value
      readTransform()
    }

  private val filament = FilamentContext.acquire()
  private val engine = filament.engine
  private val renderer = engine.createRenderer()
  private val scene = engine.createScene()
  private val cameraEntity = EntityManager.get().create()
  private val camera: Camera = engine.createCamera(cameraEntity)
  private val view = engine.createView()
  private val resourceLoader = ResourceLoader(engine)
  private val textureView = TextureView(context)
  private val uiHelper = UiHelper(UiHelper.ContextErrorPolicy.DONT_CHECK)
  private var swapChain: SwapChain? = null

  private var motion = MotionController()
  private var ownTransform = ModelTransform.identity
  private var transformProblem: String? = null
  private var loadedUri: String? = null
  private var loadNumber = 0
  private var asset: FilamentAsset? = null
  private var isModelReady = false
  private val drawnLabels = mutableMapOf<String, DrawnLabel>()
  private var frameIsStale = true
  private var lastFrameNanos = 0L
  private var isRunning = false
  private var isDestroyed = false

  init {
    scene.indirectLight = filament.light
    camera.setExposure(1f)
    view.scene = scene
    view.camera = camera
    view.blendMode = View.BlendMode.TRANSLUCENT
    view.colorGrading = filament.colorGrading
    view.multiSampleAntiAliasingOptions =
      View.MultiSampleAntiAliasingOptions().apply { enabled = true }
    renderer.clearOptions = Renderer.ClearOptions().apply { clear = true }

    addView(textureView)
    uiHelper.isOpaque = false
    uiHelper.renderCallback = this
    uiHelper.attachTo(textureView)
  }

  fun propsDidUpdate() {
    motion.spinSpeed = spinSpeed
    motion.staysPut = staysPut
    frameIsStale = true
    if (modelUri != loadedUri) {
      // The new labels are for the new model, not for the one that is leaving.
      load()
    } else if (isModelReady) {
      motion.setMode(mode)
      drawLabels()
    }
  }

  private fun readTransform() {
    try {
      ownTransform = ModelTransform.read(modelTransform)
      transformProblem = null
    } catch (error: ModelTransform.Unreadable) {
      // Keeps the last good one. This can happen every frame, so it's only reported once.
      if (error.message != transformProblem) fail(error.message)
      transformProblem = error.message
    }
  }

  // region Model

  private fun load() {
    loadedUri = modelUri
    val number = ++loadNumber
    removeModel()
    val path = modelUri?.let { Uri.parse(it).path } ?: return
    thread(name = "expo-specular-load") {
      val result = runCatching {
        val bytes = File(path).readBytes()
        ByteBuffer.allocateDirect(bytes.size).put(bytes).apply { flip() }
      }
      post {
        if (isDestroyed || number != loadNumber) return@post
        result.fold(::startLoading) { fail("The model could not be read: ${it.message}") }
      }
    }
  }

  private fun startLoading(bytes: ByteBuffer) {
    val asset = filament.assetLoader.createAsset(bytes)
    if (asset == null) {
      fail("The model could not be opened. Is it a .glb file?")
      return
    }
    this.asset = asset
    // Decodes pictures on other threads. `doFrame` waits for it.
    if (!resourceLoader.asyncBeginLoad(asset)) {
      removeModel()
      fail("The pictures in the model could not be opened.")
    }
  }

  private fun continueLoading(asset: FilamentAsset) {
    resourceLoader.asyncUpdateLoad()
    if (resourceLoader.asyncGetLoadProgress() < 1f) return
    asset.releaseSourceData()
    scene.addEntities(asset.entities)
    isModelReady = true

    // The first mode is where the model starts, not a transition.
    motion = MotionController(mode)
    motion.spinSpeed = spinSpeed
    motion.staysPut = staysPut
    readReduceMotion()
    frameIsStale = true
    drawLabels()
    onLoad(emptyMap())
  }

  private fun removeModel() {
    val asset = asset ?: return
    if (!isModelReady) resourceLoader.asyncCancelLoad()
    scene.removeEntities(asset.entities)
    filament.assetLoader.destroyAsset(asset)
    // After the asset, because its parts were still using them.
    drawnLabels.values.forEach(::destroy)
    drawnLabels.clear()
    this.asset = null
    isModelReady = false
    frameIsStale = true
  }

  /** Only touches the labels that changed. */
  private fun drawLabels() {
    val asset = asset ?: return
    val renderables = engine.renderableManager
    drawnLabels.filter { (part, drawn) -> labels[part] != drawn.label }.forEach { (part, drawn) ->
      if (drawn.entity != 0) {
        val renderable = renderables.getInstance(drawn.entity)
        renderables.setLayerMask(renderable, 0xff, 1)
        drawn.original?.let { renderables.setMaterialInstanceAt(renderable, 0, it) }
      }
      destroy(drawn)
      drawnLabels.remove(part)
    }
    for ((part, label) in labels) {
      if (part in drawnLabels) continue
      val entity = asset.getFirstEntityByName(part)
      if (entity != 0 && renderables.hasComponent(entity)) {
        drawnLabels[part] = draw(label, entity)
      } else {
        drawnLabels[part] = DrawnLabel(label)
        if (label.text.isNotEmpty()) {
          fail("The model has no part called \"$part\" to put a label on.")
        }
      }
    }
  }

  private fun draw(label: Label, entity: Int): DrawnLabel {
    val renderables = engine.renderableManager
    val renderable = renderables.getInstance(entity)
    if (label.text.isEmpty()) {
      renderables.setLayerMask(renderable, 0xff, 0)
      return DrawnLabel(label, entity)
    }

    val bounds = renderables.getAxisAlignedBoundingBox(renderable, Box())
    val sides = bounds.halfExtent.sortedDescending()
    val aspect = sides[0].toDouble() / max(sides[1].toDouble(), 1e-9)
    val texture = LabelTexture.create(engine, context.assets, label, aspect)
    val color = label.color ?: Color.WHITE
    // Parts can share a material, and every label needs its own.
    val original = renderables.getMaterialInstanceAt(renderable, 0)
    val material = MaterialInstance.duplicate(original, "label").apply {
      setParameter("baseColorIndex", 0)
      setParameter(
        "baseColorMap",
        texture,
        TextureSampler(
          TextureSampler.MinFilter.LINEAR_MIPMAP_LINEAR,
          TextureSampler.MagFilter.LINEAR,
          TextureSampler.WrapMode.CLAMP_TO_EDGE
        ).apply { anisotropy = 8f }
      )
      setParameter(
        "baseColorFactor",
        Colors.RgbaType.SRGB,
        Color.red(color) / 255f,
        Color.green(color) / 255f,
        Color.blue(color) / 255f,
        Color.alpha(color) / 255f
      )
    }
    renderables.setMaterialInstanceAt(renderable, 0, material)
    return DrawnLabel(label, entity, original, material, texture)
  }

  private fun destroy(drawn: DrawnLabel) {
    drawn.material?.let(engine::destroyMaterialInstance)
    drawn.texture?.let(engine::destroyTexture)
  }

  private fun fail(message: String) = onError(mapOf("message" to message))

  // endregion
  // region Every frame

  override fun doFrame(frameTimeNanos: Long) {
    if (!isRunning) return
    Choreographer.getInstance().postFrameCallback(this)
    val seconds = if (lastFrameNanos == 0L) 0.0 else (frameTimeNanos - lastFrameNanos) / 1e9
    lastFrameNanos = frameTimeNanos

    asset?.let { if (!isModelReady) continueLoading(it) }
    val swapChain = swapChain ?: return
    if (!uiHelper.isReadyToRender) return
    // Nothing moves and nothing changed, so the last picture is still right.
    if (!frameIsStale && (!isModelReady || motion.isResting)) return

    val finished = isModelReady && motion.advance(seconds)
    if (isModelReady) place()
    if (renderer.beginFrame(swapChain, frameTimeNanos)) {
      renderer.render(view)
      renderer.endFrame()
      frameIsStale = false
    }
    if (finished) onTransitionEnd(mapOf("mode" to motion.mode.name.lowercase()))
  }

  private fun place() {
    val asset = asset ?: return
    val pose = motion.pose
    val (centerX, centerY, centerZ) = asset.boundingBox.center
    val (halfX, halfY, halfZ) = asset.boundingBox.halfExtent

    // Pitch after yaw, around the middle of the model. Columns first.
    val (sy, cy) = sin(pose.yaw).toFloat() to cos(pose.yaw).toFloat()
    val (sp, cp) = sin(pose.pitch).toFloat() to cos(pose.pitch).toFloat()
    val x = floatArrayOf(cy, sp * sy, -cp * sy)
    val y = floatArrayOf(0f, cp, sp)
    val z = floatArrayOf(sy, -sp * cy, cp * cy)
    val move = FloatArray(3) { -(x[it] * centerX + y[it] * centerY + z[it] * centerZ) }
    val aspect = if (height > 0) width.toDouble() / height else 1.0
    val heightInPoints = max(height / resources.displayMetrics.density.toDouble(), 1.0)
    val rig = CameraRig.frame(
      width = halfX * 2.0,
      height = halfY * 2.0,
      depth = halfZ * 2.0,
      aspect = aspect,
      fill = fill,
      flatness = pose.flatness,
      scale = ownTransform.scale,
      shift = ownTransform.distance / heightInPoints
    )
    val own = ownTransform.columns(rig.viewHeight / heightInPoints)
    val turned = floatArrayOf(
      x[0], x[1], x[2], 0f,
      y[0], y[1], y[2], 0f,
      z[0], z[1], z[2], 0f,
      move[0], move[1], move[2], 1f
    )
    val matrix = FloatArray(16)
    Matrix.multiplyMM(matrix, 0, FloatArray(16) { own[it].toFloat() }, 0, turned, 0)
    val transforms = engine.transformManager
    transforms.setTransform(transforms.getInstance(asset.root), matrix)
    camera.setProjection(
      rig.verticalFieldOfViewDegrees,
      aspect,
      rig.near,
      rig.far,
      Camera.Fov.VERTICAL
    )
    camera.lookAt(0.0, 0.0, rig.distance, 0.0, 0.0, 0.0, 0.0, 1.0, 0.0)
  }

  // endregion
  // region Surface and lifecycle

  override fun onNativeWindowChanged(surface: Surface) {
    swapChain?.let(engine::destroySwapChain)
    swapChain = engine.createSwapChain(surface, uiHelper.swapChainFlags)
    frameIsStale = true
  }

  override fun onDetachedFromSurface() {
    swapChain?.let {
      engine.destroySwapChain(it)
      // The surface goes away when this returns, so Filament has to be done with it.
      engine.flushAndWait()
    }
    swapChain = null
  }

  override fun onResized(width: Int, height: Int) {
    view.viewport = Viewport(0, 0, width, height)
    frameIsStale = true
  }

  override fun onMeasure(widthMeasureSpec: Int, heightMeasureSpec: Int) {
    setMeasuredDimension(
      MeasureSpec.getSize(widthMeasureSpec),
      MeasureSpec.getSize(heightMeasureSpec)
    )
  }

  override fun onLayout(changed: Boolean, left: Int, top: Int, right: Int, bottom: Int) {
    val width = right - left
    val height = bottom - top
    textureView.measure(
      MeasureSpec.makeMeasureSpec(width, MeasureSpec.EXACTLY),
      MeasureSpec.makeMeasureSpec(height, MeasureSpec.EXACTLY)
    )
    textureView.layout(0, 0, width, height)
  }

  override fun onWindowVisibilityChanged(visibility: Int) {
    super.onWindowVisibilityChanged(visibility)
    if (visibility == VISIBLE) start() else stop()
  }

  override fun onDetachedFromWindow() {
    stop()
    super.onDetachedFromWindow()
  }

  private fun start() {
    if (isRunning || isDestroyed) return
    isRunning = true
    lastFrameNanos = 0
    frameIsStale = true
    readReduceMotion()
    Choreographer.getInstance().postFrameCallback(this)
  }

  private fun stop() {
    isRunning = false
    Choreographer.getInstance().removeFrameCallback(this)
  }

  private fun readReduceMotion() {
    motion.reduceMotion =
      Build.VERSION.SDK_INT >= Build.VERSION_CODES.O && !ValueAnimator.areAnimatorsEnabled()
  }

  fun destroy() {
    if (isDestroyed) return
    isDestroyed = true
    stop()
    uiHelper.detach()
    removeModel()
    resourceLoader.destroy()
    engine.destroyRenderer(renderer)
    engine.destroyView(view)
    engine.destroyScene(scene)
    engine.destroyCameraComponent(cameraEntity)
    EntityManager.get().destroy(cameraEntity)
    FilamentContext.release()
  }

  // endregion
  // region Gesture

  private val touchSlop = ViewConfiguration.get(context).scaledTouchSlop
  private var velocityTracker: VelocityTracker? = null
  private var lastX = 0f
  private var lastY = 0f
  private var isDragging = false

  private fun isInsideVerticalScroll() =
    generateSequence(parent) { it.parent }
      .filterIsInstance<android.view.View>()
      .any { it.canScrollVertically(1) || it.canScrollVertically(-1) }

  @SuppressLint("ClickableViewAccessibility") // Turning the model is only for looks.
  override fun onTouchEvent(event: MotionEvent): Boolean {
    if (!gestureEnabled || !isModelReady) return super.onTouchEvent(event)
    // Dragging across the whole view is half a turn.
    val turn = PI / max(width, 1)
    when (event.actionMasked) {
      MotionEvent.ACTION_DOWN -> {
        if (!motion.canDrag) return super.onTouchEvent(event)
        lastX = event.x
        lastY = event.y
        velocityTracker = VelocityTracker.obtain().apply { addMovement(event) }
      }

      MotionEvent.ACTION_MOVE -> {
        velocityTracker?.addMovement(event)
        val dx = event.x - lastX
        val dy = event.y - lastY
        if (!isDragging) {
          // Leave mostly vertical drags to a scroll view around this one.
          val isSideways = abs(dx) >= touchSlop && abs(dx) >= abs(dy)
          val isVertical = abs(dy) >= touchSlop && !isInsideVerticalScroll()
          if (!(isSideways || isVertical) || !motion.beginDrag()) return true
          isDragging = true
          parent?.requestDisallowInterceptTouchEvent(true)
          NativeGestureUtil.notifyNativeGestureStarted(this, event)
        } else {
          motion.drag(dx * turn, dy * turn)
        }
        lastX = event.x
        lastY = event.y
      }

      MotionEvent.ACTION_UP, MotionEvent.ACTION_CANCEL -> {
        if (isDragging) {
          val tracker = velocityTracker
          if (event.actionMasked == MotionEvent.ACTION_UP && tracker != null) {
            tracker.addMovement(event)
            tracker.computeCurrentVelocity(1000)
            motion.endDrag(tracker.xVelocity * turn, tracker.yVelocity * turn)
          } else {
            motion.endDrag(0.0, 0.0)
          }
          frameIsStale = true
          NativeGestureUtil.notifyNativeGestureEnded(this, event)
        }
        isDragging = false
        velocityTracker?.recycle()
        velocityTracker = null
      }
    }
    return true
  }

  // endregion
}
