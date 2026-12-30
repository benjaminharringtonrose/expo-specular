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

class NameStyle : Record {
  @Field
  val color: Int? = null

  @Field
  val fontFamily: String? = null

  @Field
  val letterSpacing: Double = 0.08

  @Field
  val textAlign: String = "left"
}

/** Draws the name in white on nothing. The material gives it its color. */
internal object NameTexture {
  private const val LONGEST_SIDE = 1024

  fun create(
    engine: Engine,
    assets: AssetManager,
    name: String,
    style: NameStyle,
    aspect: Double
  ): Texture {
    val width = LONGEST_SIDE
    val height = max((LONGEST_SIDE / max(aspect, 1.0)).roundToInt(), 8)
    val bitmap = Bitmap.createBitmap(width, height, Bitmap.Config.ARGB_8888)
    draw(Canvas(bitmap), assets, name, style)

    // Bitmaps multiply color by alpha, and the material expects them apart. The letters are all
    // white, so only alpha has to be read.
    val argb = IntArray(width * height)
    bitmap.getPixels(argb, 0, width, 0, 0, width, height)
    bitmap.recycle()
    val pixels = ByteBuffer.allocateDirect(argb.size * 4)
    for (color in argb) {
      pixels.put(-1).put(-1).put(-1).put(Color.alpha(color).toByte())
    }
    pixels.flip()

    val texture = Texture.Builder()
      .width(width)
      .height(height)
      .levels(LEVELS)
      .sampler(Texture.Sampler.SAMPLER_2D)
      .format(Texture.InternalFormat.SRGB8_A8)
      .usage(Texture.Usage.DEFAULT or Texture.Usage.GEN_MIPMAPPABLE)
      .build(engine)
    texture.setImage(
      engine,
      0,
      Texture.PixelBufferDescriptor(pixels, Texture.Format.RGBA, Texture.Type.UBYTE)
    )
    texture.generateMipmaps(engine)
    return texture
  }

  private fun draw(canvas: Canvas, assets: AssetManager, name: String, style: NameStyle) {
    val width = canvas.width.toFloat()
    val height = canvas.height.toFloat()
    val paint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
      color = Color.WHITE
      typeface = typeface(style.fontFamily, assets)
      letterSpacing = style.letterSpacing.toFloat()
      textSize = height * 0.72f
    }
    // Fill the height, then shrink long names until they fit the width.
    val available = width * 0.98f
    val natural = paint.measureText(name)
    if (natural > available) paint.textSize *= available / natural
    val used = min(natural, available)
    val left = when (style.textAlign) {
      "center" -> (width - used) / 2
      "right" -> width - used - width * 0.01f
      else -> width * 0.01f
    }
    canvas.drawText(name, left, (height - paint.ascent() - paint.descent()) / 2, paint)
  }

  private fun typeface(family: String?, assets: AssetManager): Typeface = if (family == null) {
    Typeface.create("sans-serif-medium", Typeface.NORMAL)
  } else {
    // Also knows the fonts that expo-font loaded.
    ReactFontManager.getInstance().getTypeface(family, Typeface.NORMAL, assets)
  }

  private const val LEVELS = 4
}
