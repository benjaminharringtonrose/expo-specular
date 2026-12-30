package expo.modules.specular.core

import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

class StudioLightTest {
  @Test
  fun pixelsAreCompleteAndBright() {
    val pixels = StudioLight.pixels()
    assertEquals(StudioLight.WIDTH * StudioLight.HEIGHT, pixels.size)
    assertTrue(pixels.all { it.isFinite() && it > 0 })
    assertTrue(pixels.max() > 4)
  }
}
