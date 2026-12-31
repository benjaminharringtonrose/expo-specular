package expo.modules.specular

import android.content.res.AssetManager
import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import android.graphics.Typeface
import com.facebook.react.common.assets.ReactFontManager
import com.google.android.filament.Engine
import com.google.android.filament.Texture
import expo.modules.kotlin.records.Field
import expo.modules.kotlin.records.Record
import java.nio.ByteBuffer
import kotlin.math.max
import kotlin.math.min
import kotlin.math.roundToInt

data class Label(
  @Field val text: String = "",
  @Field val color: Int? = null,
  @Field val fontFamily: String? = null,
  @Field val letterSpacing: Double = 0.08,
  @Field val textAlign: String = "left"
) : Record

/** Draws labels in white on nothing. The material gives them their color. */
internal object LabelTexture {
  private const val LONGEST_SIDE = 1024
  private const val LEVELS = 4

  /** `aspect` is the width of the part divided by its height. */
  fun create(engine: Engine, aspect: Double): Texture = Texture.Builder()
    .width(LONGEST_SIDE)
    .height(max((LONGEST_SIDE / max(aspect, 1.0)).roundToInt(), 8))
    .levels(LEVELS)
    .sampler(Texture.Sampler.SAMPLER_2D)
    // Only stores how opaque each pixel is. The rest is always white.
    .format(Texture.InternalFormat.R8)
    .swizzle(
      Texture.Swizzle.SUBSTITUTE_ONE,
      Texture.Swizzle.SUBSTITUTE_ONE,
      Texture.Swizzle.SUBSTITUTE_ONE,
      Texture.Swizzle.CHANNEL_0
    )
    .usage(Texture.Usage.DEFAULT or Texture.Usage.GEN_MIPMAPPABLE)
    .build(engine)

  fun draw(texture: Texture, engine: Engine, assets: AssetManager, label: Label) {
    val bitmap =
      Bitmap.createBitmap(texture.getWidth(0), texture.getHeight(0), Bitmap.Config.ALPHA_8)
    draw(Canvas(bitmap), assets, label)
    val pixels = ByteBuffer.allocateDirect(bitmap.byteCount)
    bitmap.copyPixelsToBuffer(pixels)
    bitmap.recycle()
    pixels.flip()
    texture.setImage(
      engine,
      0,
      Texture.PixelBufferDescriptor(pixels, Texture.Format.R, Texture.Type.UBYTE)
    )
    texture.generateMipmaps(engine)
  }

  private fun draw(canvas: Canvas, assets: AssetManager, label: Label) {
    val width = canvas.width.toFloat()
    val height = canvas.height.toFloat()
    val paint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
      color = Color.WHITE
      typeface = typeface(label.fontFamily, assets)
      letterSpacing = label.letterSpacing.toFloat()
      textSize = height * 0.72f
    }
    // Fill the height, then shrink long texts until they fit the width.
    val available = width * 0.98f
    val natural = paint.measureText(label.text)
    if (natural > available) paint.textSize *= available / natural
    val used = min(natural, available)
    val left = when (label.textAlign) {
      "center" -> (width - used) / 2
      "right" -> width - used - width * 0.01f
      else -> width * 0.01f
    }
    canvas.drawText(label.text, left, (height - paint.ascent() - paint.descent()) / 2, paint)
  }

  private fun typeface(family: String?, assets: AssetManager): Typeface = if (family == null) {
    Typeface.create("sans-serif-medium", Typeface.NORMAL)
  } else {
    // Also knows the fonts that expo-font loaded.
    ReactFontManager.getInstance().getTypeface(family, Typeface.NORMAL, assets)
  }
}
