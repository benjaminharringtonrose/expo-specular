package expo.modules.specular.core

import kotlin.math.PI
import kotlin.math.tan
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

class CameraRigTest {
  private fun rig(flatness: Double, aspect: Double = 1.0) =
    CameraRig.frame(1.6, 1.0, 0.02, aspect, 0.8, flatness)

  /** How tall something is on screen, as a fraction of the view, at a distance from the camera. */
  private fun CameraRig.shown(height: Double, at: Double = distance) =
    height / (2 * at * tan(verticalFieldOfViewDegrees * PI / 360))

  @Test
  fun theFrontFillsTheView() {
    assertEquals(0.8, rig(0.0, aspect = 0.5).shown(1.6) / 0.5, 1e-9)
    assertEquals(0.8, rig(0.0, aspect = 4.0).shown(1.0), 1e-9)
  }

  @Test
  fun flatteningKeepsTheSizeAndRemovesPerspective() {
    val flat = rig(1.0)
    assertEquals(rig(0.0).shown(1.0), flat.shown(1.0), 1e-9)
    assertEquals(1.0, flat.shown(1.0, flat.distance - 0.8) / flat.shown(1.0, flat.distance + 0.8), 0.02)
  }

  @Test
  fun survivesAnEmptyModelAndView() {
    val rig = CameraRig.frame(0.0, 0.0, 0.0, 0.0, 0.0, 0.0)
    assertTrue(rig.distance.isFinite() && rig.distance > 0 && rig.near < rig.far)
  }
}
