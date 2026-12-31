package expo.modules.specular

import android.content.res.AssetManager
import android.os.Handler
import android.os.Looper
import com.google.android.filament.ColorGrading
import com.google.android.filament.Engine
import com.google.android.filament.EntityManager
import com.google.android.filament.Filament
import com.google.android.filament.IndirectLight
import com.google.android.filament.Texture
import com.google.android.filament.ToneMapper
import com.google.android.filament.gltfio.AssetLoader
import com.google.android.filament.gltfio.Gltfio
import com.google.android.filament.gltfio.UbershaderProvider
import java.nio.ByteBuffer
import java.nio.ByteOrder

/** What all views share, because an engine is expensive. Only use it on the main thread. */
internal class FilamentContext private constructor(assets: AssetManager) {
  val engine: Engine = Engine.create()
  private val materials = UbershaderProvider(engine)
  val assetLoader = AssetLoader(engine, materials, EntityManager.get())
  val colorGrading: ColorGrading = ColorGrading.Builder()
    // Keeps the colors of the model as they were drawn.
    .toneMapper(ToneMapper.PBRNeutralToneMapper())
    .build(engine)
  private val reflections = loadReflections(assets)
  val light: IndirectLight = IndirectLight.Builder()
    .reflections(reflections)
    .intensity(LIGHT)
    .build(engine)

  /**
   * The light of `StudioLight.swift`, ready to use. `ReflectionsTests.swift` makes the file. Filament
   * can work it out by itself, but that takes long enough to freeze the app.
   */
  private fun loadReflections(assets: AssetManager): Texture {
    val bytes = assets.open("expo-specular/studio.bin").use { it.readBytes() }
    val pixels = ByteBuffer.allocateDirect(bytes.size).order(ByteOrder.nativeOrder()).put(bytes)
    val gray = Texture.Swizzle.CHANNEL_0
    val texture = Texture.Builder()
      .width(LIGHT_SIZE)
      .height(LIGHT_SIZE)
      .levels(LIGHT_LEVELS)
      .sampler(Texture.Sampler.SAMPLER_CUBEMAP)
      .format(Texture.InternalFormat.R16F)
      .swizzle(gray, gray, gray, Texture.Swizzle.SUBSTITUTE_ONE)
      .build(engine)
    var start = 0
    for (level in 0 until LIGHT_LEVELS) {
      val size = LIGHT_SIZE shr level
      val length = size * 6 * Short.SIZE_BYTES
      // Row by row, because Filament 1.75 refuses more than one for the smaller sizes: it halves
      // the height it is given once more for every level.
      for (row in 0 until size) {
        pixels.limit(start + length).position(start)
        texture.setImage(
          engine, level, 0, row, 0, size, 1, 6,
          Texture.PixelBufferDescriptor(pixels.slice(), Texture.Format.R, Texture.Type.HALF)
        )
        start += length
      }
    }
    return texture
  }

  private fun destroy() {
    engine.destroyIndirectLight(light)
    engine.destroyTexture(reflections)
    engine.destroyColorGrading(colorGrading)
    assetLoader.destroy()
    materials.destroyMaterials()
    materials.destroy()
    engine.destroy()
  }

  companion object {
    /** Makes the model about as bright as on iOS, where the renderer adjusts its own exposure. */
    private const val LIGHT = 1.35f
    private const val LIGHT_SIZE = 128
    private const val LIGHT_LEVELS = 5

    /** Long enough to go to another screen and back without starting over. */
    private const val KEEP_MILLIS = 10_000L

    private val handler = Handler(Looper.getMainLooper())
    private val destroyUnused = Runnable {
      shared?.destroy()
      shared = null
    }
    private var shared: FilamentContext? = null
    private var users = 0

    init {
      Filament.init()
      Gltfio.init()
    }

    fun acquire(assets: AssetManager): FilamentContext {
      handler.removeCallbacks(destroyUnused)
      users++
      return shared ?: FilamentContext(assets).also { shared = it }
    }

    fun release() {
      users--
      if (users == 0) handler.postDelayed(destroyUnused, KEEP_MILLIS)
    }
  }
}
