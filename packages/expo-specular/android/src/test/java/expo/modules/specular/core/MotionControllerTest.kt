package expo.modules.specular.core

import java.io.File
import org.json.JSONArray
import org.json.JSONObject
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

/** The behavior itself is tested in Swift. This holds the Kotlin copy to the same numbers. */
class MotionControllerTest {
  private fun JSONArray.objects() = (0 until length()).map(::getJSONObject)

  @Test
  fun matchesTheRecordedMotion() {
    // Gradle runs unit tests from the module's android folder.
    val fixtures = JSONArray(File("../fixtures/motion.json").readText()).objects()
    assertTrue(fixtures.isNotEmpty())
    fixtures.forEach(::replay)
  }

  private fun replay(fixture: JSONObject) {
    val name = fixture.getString("name")
    val events = fixture.getJSONArray("events").objects().groupBy { it.getInt("frame") }
    val samples = fixture.getJSONArray("samples").objects().associateBy { it.getInt("frame") }
    assertTrue(name, samples.isNotEmpty())
    val finished = mutableListOf<Int>()
    val motion = MotionController()

    for (frame in 0 until fixture.getInt("frames")) {
      events[frame].orEmpty().forEach { send(it, motion) }
      if (motion.advance(1.0 / 60)) finished += frame
      val expected = samples[frame] ?: continue
      val pose = motion.pose
      val place = "$name, frame $frame"
      assertEquals(place, expected.getDouble("yaw"), pose.yaw, 1e-9)
      assertEquals(place, expected.getDouble("pitch"), pose.pitch, 1e-9)
      assertEquals(place, expected.getDouble("flatness"), pose.flatness, 1e-9)
    }
    val expected = fixture.getJSONArray("finishedAt")
    assertEquals(name, (0 until expected.length()).map(expected::getInt), finished)
  }

  private fun send(event: JSONObject, motion: MotionController) {
    if (event.has("phase")) motion.setPhase(MotionPhase.valueOf(event.getString("phase").uppercase()))
    if (event.has("stay")) motion.staysPut = event.getBoolean("stay")
    if (event.optBoolean("begin")) motion.beginDrag()
    event.optJSONArray("drag")?.let { motion.drag(it.getDouble(0), it.getDouble(1)) }
    event.optJSONArray("end")?.let { motion.endDrag(it.getDouble(0), it.getDouble(1)) }
  }

  @Test
  fun startingFlatIsAlreadySettled() {
    val motion = MotionController(MotionPhase.FLAT)
    assertTrue(motion.isResting)
    assertFalse(motion.beginDrag())
    assertFalse(motion.advance(0.1))
    assertEquals(Pose(0.0, 0.0, 1.0), motion.pose)
  }

  @Test
  fun reduceMotionStopsSwayAndSpin() {
    val motion = MotionController()
    motion.reduceMotion = true
    motion.setPhase(MotionPhase.SPINNING)
    val finished = (0 until 120).count { motion.advance(1.0 / 60) }
    assertEquals(1, finished)
    assertEquals(0.0, motion.pose.yaw, 0.0)
  }
}
