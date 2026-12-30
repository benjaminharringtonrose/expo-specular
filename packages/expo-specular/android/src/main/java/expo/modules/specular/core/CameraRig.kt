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
 */
data class CameraRig(
  val distance: Double,
  val verticalFieldOfViewDegrees: Double,
  val near: Double,
  val far: Double
) {
  companion object {
    private const val HALF_ANGLE = PI / 12

    /** How much perspective is left when flat. Zero would put the camera infinitely far away. */
    private const val FLAT_PERSPECTIVE = 0.02

    /**
     * @param fill How much of the view the front of the model takes up, from 0 to 1.
     * @param aspect Width of the view divided by its height.
     */
    fun frame(
      width: Double,
      height: Double,
      depth: Double,
      aspect: Double,
      fill: Double,
      flatness: Double
    ): CameraRig {
      val halfHeight = max(height / 2, width / 2 / max(aspect, 0.001)) / fill.coerceIn(0.01, 1.0)
      val perspective = 1 + (FLAT_PERSPECTIVE - 1) * flatness.coerceIn(0.0, 1.0)
      val slope = tan(HALF_ANGLE) * perspective
      val radius = max(sqrt(width * width + height * height + depth * depth) / 2, 1e-6)
      val distance = max(halfHeight, 1e-6) / slope
      return CameraRig(
        distance = distance,
        verticalFieldOfViewDegrees = 2 * atan(slope) * 180 / PI,
        near = max(distance - radius * 1.5, distance * 0.01),
        far = distance + radius * 1.5
      )
    }
  }
}
