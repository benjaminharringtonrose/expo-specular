package expo.modules.specular

import com.google.android.filament.ColorGrading
import com.google.android.filament.Engine
import com.google.android.filament.EntityManager
import com.google.android.filament.IndirectLight
import com.google.android.filament.Texture
import com.google.android.filament.ToneMapper
import com.google.android.filament.gltfio.AssetLoader
import com.google.android.filament.gltfio.UbershaderProvider
import com.google.android.filament.utils.IBLPrefilterContext
import com.google.android.filament.utils.Utils
import expo.modules.specular.core.StudioLight
import java.nio.ByteBuffer
import java.nio.ByteOrder

/** What all views share, because an engine is expensive. Only use it on the main thread. */
internal class FilamentContext private constructor() {
  val engine: Engine = Engine.create()
  private val materials = UbershaderProvider(engine)
  val assetLoader = AssetLoader(engine, materials, EntityManager.get())
  val colorGrading: ColorGrading = ColorGrading.Builder()
    // Keeps the colors of the model as they were drawn.
    .toneMapper(ToneMapper.PBRNeutralToneMapper())
    .build(engine)
  private val reflections = createReflections()
  val light: IndirectLight = IndirectLight.Builder()
    .reflections(reflections)
    .intensity(LIGHT)
    .build(engine)

  private fun createReflections(): Texture {
    val brightness = StudioLight.pixels()
    val pixels = ByteBuffer.allocateDirect(brightness.size * 3 * Float.SIZE_BYTES)
      .order(ByteOrder.nativeOrder())
    for (value in brightness) {
      pixels.putFloat(value).putFloat(value).putFloat(value)
    }
    pixels.flip()
    val picture = Texture.Builder()
      .width(StudioLight.WIDTH)
      .height(StudioLight.HEIGHT)
      // The prefilter reads every smaller size, down to a single pixel.
      .levels(Int.SIZE_BITS - StudioLight.WIDTH.countLeadingZeroBits())
      .sampler(Texture.Sampler.SAMPLER_2D)
      .format(Texture.InternalFormat.R11F_G11F_B10F)
      .usage(Texture.Usage.DEFAULT or Texture.Usage.GEN_MIPMAPPABLE)
      .build(engine)
    picture.setImage(
      engine,
      0,
      Texture.PixelBufferDescriptor(pixels, Texture.Format.RGB, Texture.Type.FLOAT)
    )
    picture.generateMipmaps(engine)

    val prefilter = IBLPrefilterContext(engine)
    val toCubemap = IBLPrefilterContext.EquirectangularToCubemap(prefilter)
    val filter = IBLPrefilterContext.SpecularFilter(prefilter)
    val cubemap = toCubemap.run(picture)
    val result = filter.run(cubemap)
    engine.destroyTexture(picture)
    engine.destroyTexture(cubemap)
    filter.destroy()
    toCubemap.destroy()
    prefilter.destroy()
    return result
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

    private var shared: FilamentContext? = null
    private var users = 0

    init {
      Utils.init()
    }

    fun acquire(): FilamentContext {
      val context = shared ?: FilamentContext().also { shared = it }
      users++
      return context
    }

    fun release() {
      users--
      if (users == 0) {
        shared?.destroy()
        shared = null
      }
    }
  }
}
