package expo.modules.specular.core

import kotlin.math.abs

/**
 * A small photo studio, drawn in code: soft boxes in a dim room. Shiny surfaces need something to
 * reflect, and this way neither platform has to ship an image.
 *
 * `StudioLight.swift` is the same code in Swift. Change both together.
 */
object StudioLight {
  const val WIDTH = 256
  const val HEIGHT = 128

  private class SoftBox(
    val azimuth: Double,
    val elevation: Double,
    val halfWidth: Double,
    val halfHeight: Double,
    val brightness: Double
  )

  // Degrees. Azimuth 0 is behind the camera, where the front of the model looks.
  private val boxes = listOf(
    SoftBox(azimuth = 0.0, elevation = 62.0, halfWidth = 70.0, halfHeight = 16.0, brightness = 5.0),
    SoftBox(azimuth = -52.0, elevation = 12.0, halfWidth = 13.0, halfHeight = 38.0, brightness = 4.0),
    SoftBox(azimuth = 58.0, elevation = 8.0, halfWidth = 7.0, halfHeight = 42.0, brightness = 3.0),
    SoftBox(azimuth = 180.0, elevation = 25.0, halfWidth = 45.0, halfHeight = 22.0, brightness = 3.0)
  )

  /** Linear brightness, row by row from the top. The middle column is azimuth 0. */
  fun pixels(): FloatArray {
    val result = FloatArray(WIDTH * HEIGHT)
    for (row in 0 until HEIGHT) {
      val elevation = 90 - (row + 0.5) / HEIGHT * 180
      for (column in 0 until WIDTH) {
        val azimuth = (column + 0.5) / WIDTH * 360 - 180
        result[row * WIDTH + column] = brightness(azimuth, elevation).toFloat()
      }
    }
    return result
  }

  fun brightness(azimuth: Double, elevation: Double): Double {
    var total = 0.22 + 0.33 * (elevation + 90) / 180
    for (box in boxes) {
      var turn = abs(azimuth - box.azimuth)
      if (turn > 180) turn = 360 - turn
      val across = edge(turn, box.halfWidth)
      val along = edge(abs(elevation - box.elevation), box.halfHeight)
      total += box.brightness * across * along
    }
    return total
  }

  /** 1 inside the box, 0 outside, with a soft border. */
  private fun edge(offset: Double, half: Double): Double {
    val t = ((half + 5 - offset) / 10).coerceIn(0.0, 1.0)
    return t * t * (3 - 2 * t)
  }
}
