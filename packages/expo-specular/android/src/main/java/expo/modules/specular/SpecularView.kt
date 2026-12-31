package expo.modules.specular

import android.animation.ValueAnimator
import android.annotation.SuppressLint
import android.content.Context
import android.graphics.Color
import android.graphics.Rect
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
import com.google.android.filament.Fence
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
import java.io.FileInputStream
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
  /** A part of the model with a label on it. Entity 0 means that the model has no such part. */
  private class LabeledPart(val entity: Int) {
    var label: Label? = null
    var original: MaterialInstance? = null
    var material: MaterialInstance? = null
    var texture: Texture? = null
  }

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

  private val filament = FilamentContext.acquire(context.assets)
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
  private var hasLoaded = false
  private var hiddenTarget: SwapChain? = null
  private var warmUpFence: Fence? = null
  private var center = FloatArray(3)
  private var halfSize = FloatArray(3)
  private val labeledParts = mutableMapOf<String, LabeledPart>()
  private var frameIsStale = true
  private var lastFrameNanos = 0L
  private var isRunning = false
  private var isScheduled = false
  private var isSeen = true
  private var lastLookNanos = 0L
  private var isDestroyed = false

  init {
    scene.indirectLight = filament.light
    camera.setExposure(1f)
    view.scene = scene
    view.camera = camera
    view.blendMode = View.BlendMode.TRANSLUCENT
    view.colorGrading = filament.colorGrading
    view.setShadowingEnabled(false)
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
    if (modelUri != loadedUri) {
      // The new labels are for the new model, not for the one that is leaving.
      load()
    } else if (isModelReady) {
      motion.setMode(mode)
      drawLabels()
    }
    if (!gestureEnabled || !motion.canDrag) stopDragging()
    redraw()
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
        FileInputStream(path).channel.use { file ->
          val bytes = ByteBuffer.allocateDirect(file.size().toInt())
          while (bytes.hasRemaining() && file.read(bytes) >= 0) continue
          bytes.apply { flip() }
        }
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
      return
    }
    schedule()
  }

  private fun continueLoading(asset: FilamentAsset) {
    resourceLoader.asyncUpdateLoad()
    if (resourceLoader.asyncGetLoadProgress() < 1f) return
    asset.releaseSourceData()
    center = asset.boundingBox.center
    halfSize = asset.boundingBox.halfExtent
    scene.addEntities(asset.entities)
    isModelReady = true

    // The first mode is where the model starts, not a transition.
    motion = MotionController(mode)
    motion.spinSpeed = spinSpeed
    motion.staysPut = staysPut
    readReduceMotion()
    frameIsStale = true
    drawLabels()
  }

  /**
   * Filament draws on a thread of its own, and only gets its materials ready for the first picture.
   * That can take a second, so `onLoad` waits for it. While the app holds its launch screen, this
   * view has no surface yet, and the picture is drawn where nobody sees it.
   */
  private fun warmUp(frameTimeNanos: Long) {
    val fence = warmUpFence
    if (fence == null) {
      val target = swapChain ?: hiddenTarget ?: engine
        .createSwapChain(HIDDEN_SIZE, HIDDEN_SIZE, uiHelper.swapChainFlags)
        .also {
          hiddenTarget = it
          view.viewport = Viewport(0, 0, HIDDEN_SIZE, HIDDEN_SIZE)
        }
      if (!renderer.beginFrame(target, frameTimeNanos)) return
      place()
      renderer.render(view)
      renderer.endFrame()
      warmUpFence = engine.createFence()
      engine.flush()
    } else if (fence.wait(Fence.Mode.DONT_FLUSH, 0) != Fence.FenceStatus.TIMEOUT_EXPIRED) {
      endWarmUp()
      hasLoaded = true
      redraw()
      onLoad(emptyMap())
    }
  }

  private fun endWarmUp() {
    warmUpFence?.let(engine::destroyFence)
    warmUpFence = null
    hiddenTarget?.let(engine::destroySwapChain)
    hiddenTarget = null
  }

  private fun removeModel() {
    val asset = asset ?: return
    stopDragging()
    if (!isModelReady) resourceLoader.asyncCancelLoad()
    scene.removeEntities(asset.entities)
    filament.assetLoader.destroyAsset(asset)
    // After the asset, because its parts were still using them.
    labeledParts.values.forEach(::destroy)
    labeledParts.clear()
    this.asset = null
    isModelReady = false
    hasLoaded = false
    endWarmUp()
    frameIsStale = true
  }

  /** Only touches the labels that changed. */
  private fun drawLabels() {
    val asset = asset ?: return
    val renderables = engine.renderableManager
    labeledParts.filterKeys { it !in labels }.forEach { (name, part) ->
      if (part.entity != 0) {
        val renderable = renderables.getInstance(part.entity)
        renderables.setLayerMask(renderable, 0xff, 1)
        part.original?.let { renderables.setMaterialInstanceAt(renderable, 0, it) }
      }
      destroy(part)
      labeledParts.remove(name)
    }
    for ((name, label) in labels) {
      val part = labeledParts.getOrPut(name) {
        val entity = asset.getFirstEntityByName(name)
        LabeledPart(if (entity != 0 && renderables.hasComponent(entity)) entity else 0)
      }
      if (part.label == label) continue
      part.label = label
      if (part.entity != 0) {
        draw(label, part)
      } else if (label.text.isNotEmpty()) {
        fail("The model has no part called \"$name\" to put a label on.")
      }
    }
  }

  private fun draw(label: Label, part: LabeledPart) {
    val renderables = engine.renderableManager
    val renderable = renderables.getInstance(part.entity)
    renderables.setLayerMask(renderable, 0xff, if (label.text.isEmpty()) 0 else 1)
    if (label.text.isEmpty()) return

    val texture = part.texture ?: run {
      val sides = renderables.getAxisAlignedBoundingBox(renderable, Box())
        .halfExtent.sortedDescending()
      val aspect = sides[0].toDouble() / max(sides[1].toDouble(), 1e-9)
      LabelTexture.create(engine, aspect).also { part.texture = it }
    }
    LabelTexture.draw(texture, engine, context.assets, label)
    val material = part.material ?: run {
      // Parts can share a material, and every label needs its own.
      val original = renderables.getMaterialInstanceAt(renderable, 0)
      part.original = original
      MaterialInstance.duplicate(original, "label").also {
        it.setParameter("baseColorIndex", 0)
        it.setParameter("baseColorMap", texture, labelSampler)
        renderables.setMaterialInstanceAt(renderable, 0, it)
        part.material = it
      }
    }
    val color = label.color ?: Color.WHITE
    material.setParameter(
      "baseColorFactor",
      Colors.RgbaType.SRGB,
      Color.red(color) / 255f,
      Color.green(color) / 255f,
      Color.blue(color) / 255f,
      Color.alpha(color) / 255f
    )
  }

  private val labelSampler = TextureSampler(
    TextureSampler.MinFilter.LINEAR_MIPMAP_LINEAR,
    TextureSampler.MagFilter.LINEAR,
    TextureSampler.WrapMode.CLAMP_TO_EDGE
  ).apply { anisotropy = 8f }

  private fun destroy(part: LabeledPart) {
    part.material?.let(engine::destroyMaterialInstance)
    part.texture?.let(engine::destroyTexture)
  }

  private fun fail(message: String) = onError(mapOf("message" to message))

  // endregion
  // region Every frame

  /** Draws at least one more picture. */
  private fun redraw() {
    frameIsStale = true
    schedule()
  }

  private fun schedule(delayMillis: Long = 0) {
    if (!isRunning || isScheduled) return
    isScheduled = true
    Choreographer.getInstance().postFrameCallbackDelayed(this, delayMillis)
  }

  override fun doFrame(frameTimeNanos: Long) {
    isScheduled = false
    if (!isRunning) return
    asset?.let { if (!isModelReady) continueLoading(it) }
    if (asset != null && !isModelReady) schedule()

    if (isModelReady && !hasLoaded) {
      // The model starts to move when it can be seen.
      lastFrameNanos = 0
      warmUp(frameTimeNanos)
      return schedule()
    }

    // Without a surface there is nothing to draw on. Getting one calls `redraw`.
    val swapChain = swapChain ?: return
    // Nothing moves and nothing changed, so the last picture is still right. Whatever changes that
    // calls `redraw`.
    if (!frameIsStale && (!isModelReady || motion.isResting)) {
      lastFrameNanos = 0
      return
    }

    val nanos = if (lastFrameNanos == 0L) 0L else frameTimeNanos - lastFrameNanos
    if (motion.isCalm && !frameIsStale && nanos in 1 until CALM_FRAME_NANOS) return schedule()
    lastFrameNanos = frameTimeNanos
    val finished = isModelReady && motion.advance(nanos / 1e9)

    if (isOnScreen(frameTimeNanos)) {
      // Stays stale when Filament skips this frame, or the last one of a movement could get lost.
      frameIsStale = true
      if (isModelReady) place()
      if (uiHelper.isReadyToRender && renderer.beginFrame(swapChain, frameTimeNanos)) {
        renderer.render(view)
        renderer.endFrame()
        frameIsStale = false
      }
      schedule()
    } else {
      // Time goes on, so changes of mode still finish.
      frameIsStale = true
      schedule(LOOK_MILLIS)
    }
    if (finished) onTransitionEnd(mapOf("mode" to motion.mode.name.lowercase()))
  }

  /** False when the view is scrolled away or see-through. Only looks a few times per second. */
  private fun isOnScreen(nanos: Long): Boolean {
    if (nanos - lastLookNanos >= LOOK_MILLIS * 1_000_000) {
      lastLookNanos = nanos
      isSeen = isShown && getGlobalVisibleRect(Rect()) &&
        generateSequence<Any>(this) { (it as? android.view.View)?.parent }
          .none { it is android.view.View && it.alpha == 0f }
    }
    return isSeen
  }

  private fun place() {
    val asset = asset ?: return
    val pose = motion.pose
    val (centerX, centerY, centerZ) = center
    val (halfX, halfY, halfZ) = halfSize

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
    redraw()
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
    redraw()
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
    lastLookNanos = 0
    readReduceMotion()
    redraw()
  }

  private fun stop() {
    isRunning = false
    isScheduled = false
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
  private var finger = MotionEvent.INVALID_POINTER_ID
  private var lastX = 0f
  private var lastY = 0f
  private var isDragging = false
  private var hasToldReact = false

  private fun isInsideVerticalScroll() =
    generateSequence(parent) { it.parent }
      .filterIsInstance<android.view.View>()
      .any { it.canScrollVertically(1) || it.canScrollVertically(-1) }

  private fun follow(event: MotionEvent, index: Int) {
    finger = event.getPointerId(index)
    lastX = event.getX(index)
    lastY = event.getY(index)
  }

  /** Lets go without a throw. */
  private fun stopDragging() {
    if (!isDragging) return
    isDragging = false
    motion.endDrag(0.0, 0.0)
    redraw()
  }

  @SuppressLint("ClickableViewAccessibility") // Turning the model is only for looks.
  override fun onTouchEvent(event: MotionEvent): Boolean {
    val canDrag = gestureEnabled && isModelReady && motion.canDrag
    if (event.actionMasked == MotionEvent.ACTION_DOWN) {
      if (!canDrag) return super.onTouchEvent(event)
      follow(event, 0)
      velocityTracker?.recycle()
      velocityTracker = VelocityTracker.obtain()
    }
    val tracker = velocityTracker ?: return super.onTouchEvent(event)
    tracker.addMovement(event)
    when (event.actionMasked) {
      MotionEvent.ACTION_MOVE -> {
        val index = event.findPointerIndex(finger)
        if (canDrag && index >= 0) moveTo(event, event.getX(index), event.getY(index))
      }

      // Another finger takes over, from where it is now.
      MotionEvent.ACTION_POINTER_UP -> if (event.getPointerId(event.actionIndex) == finger) {
        follow(event, if (event.actionIndex == 0) 1 else 0)
      }

      MotionEvent.ACTION_UP, MotionEvent.ACTION_CANCEL -> {
        if (isDragging && event.actionMasked == MotionEvent.ACTION_UP) {
          val turn = turnPerPixel()
          tracker.computeCurrentVelocity(1000)
          isDragging = false
          motion.endDrag(tracker.getXVelocity(finger) * turn, tracker.getYVelocity(finger) * turn)
          redraw()
        }
        stopDragging()
        if (hasToldReact) NativeGestureUtil.notifyNativeGestureEnded(this, event)
        hasToldReact = false
        tracker.recycle()
        velocityTracker = null
      }
    }
    return true
  }

  private fun moveTo(event: MotionEvent, x: Float, y: Float) {
    val dx = x - lastX
    val dy = y - lastY
    if (isDragging) {
      motion.drag(dx * turnPerPixel(), dy * turnPerPixel())
    } else {
      // Leave mostly vertical drags to a scroll view around this one.
      val isSideways = abs(dx) >= touchSlop && abs(dx) >= abs(dy)
      val isVertical = abs(dy) >= touchSlop && !isInsideVerticalScroll()
      if (!(isSideways || isVertical) || !motion.beginDrag()) return
      isDragging = true
      parent?.requestDisallowInterceptTouchEvent(true)
      if (!hasToldReact) NativeGestureUtil.notifyNativeGestureStarted(this, event)
      hasToldReact = true
    }
    lastX = x
    lastY = y
    redraw()
  }

  /** Dragging across the whole view is half a turn. */
  private fun turnPerPixel() = PI / max(width, 1)

  // endregion

  private companion object {
    /** Swaying is so slow that 30 frames per second look the same. A bit less, to not miss one. */
    const val CALM_FRAME_NANOS = 31_000_000L

    /** How long to wait before looking again whether the view is on screen. */
    const val LOOK_MILLIS = 100L

    /** In pixels. Only what is drawn matters, not how large. */
    const val HIDDEN_SIZE = 64
  }
}
