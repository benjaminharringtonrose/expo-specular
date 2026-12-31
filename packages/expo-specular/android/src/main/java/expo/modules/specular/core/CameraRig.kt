package expo.modules.specular.core

import kotlin.math.PI
import kotlin.math.atan
import kotlin.math.max
import kotlin.math.sqrt
import kotlin.math.tan

/**
 * Where the camera stands so the model keeps its size on screen while the perspective changes.
 *
 * `CameraRig.swift` is the same code in Swift. Change both together.
 *
 * @property distance From the center of the model.
 * @property viewHeight How much fits in the view from top to bottom, at the center of the model.
 */
data class CameraRig(
  val distance: Double,
  val verticalFieldOfViewDegrees: Double,
  val near: Double,
  val far: Double,
  val viewHeight: Double
) {
  companion object {
    private const val HALF_ANGLE = PI / 12

    /** How much perspective is left when flat. Zero would put the camera infinitely far away. */
    private const val FLAT_PERSPECTIVE = 0.02

    /**
     * @param fill How much of the view the front of the model takes up, from 0 to 1.
     * @param aspect Width of the view divided by its height.
     * @param scale How much bigger the app makes the model.
     * @param shift How far the app moves the model, as a fraction of the height of the view.
     */
    fun frame(
      width: Double,
      height: Double,
      depth: Double,
      aspect: Double,
      fill: Double,
      flatness: Double,
      scale: Double = 1.0,
      shift: Double = 0.0
    ): CameraRig {
      val halfHeight = max(height / 2, width / 2 / max(aspect, 0.001)) / fill.coerceIn(0.01, 1.0)
      val perspective = 1 + (FLAT_PERSPECTIVE - 1) * flatness.coerceIn(0.0, 1.0)
      val slope = tan(HALF_ANGLE) * perspective
      val radius = max(sqrt(width * width + height * height + depth * depth) / 2, 1e-6)
      val distance = max(halfHeight, 1e-6) / slope
      val viewHeight = 2 * max(halfHeight, 1e-6)
      val reach = radius * 1.5 * max(scale, 1.0) + shift * viewHeight
      return CameraRig(
        distance = distance,
        verticalFieldOfViewDegrees = 2 * atan(slope) * 180 / PI,
        near = max(distance - reach, distance * 0.01),
        far = distance + reach,
        viewHeight = viewHeight
      )
    }
  }
}
