package expo.modules.specular.core

import java.io.File
import org.json.JSONArray
import org.json.JSONObject
import org.junit.Assert.assertArrayEquals
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

/** The behavior itself is tested in Swift. This holds the Kotlin copy to the same numbers. */
class ModelTransformTest {
  private fun plain(value: Any): Any = when (value) {
    is JSONArray -> (0 until value.length()).map { plain(value.get(it)) }
    is JSONObject -> value.keys().asSequence().associateWith { plain(value.get(it)) }
    else -> value
  }

  @Test
  @Suppress("UNCHECKED_CAST")
  fun matchesTheRecordedTransforms() {
    val fixtures = JSONArray(File("../fixtures/transforms.json").readText())
    assertTrue(fixtures.length() > 0)
    for (fixture in (0 until fixtures.length()).map(fixtures::getJSONObject)) {
      val name = fixture.getString("name")
      val steps = plain(fixture.getJSONArray("steps")) as List<Map<String, Any?>>
      val result = runCatching { ModelTransform.read(steps) }
      result.onSuccess {
        val expected = fixture.getJSONArray("columns")
        assertArrayEquals(name, DoubleArray(16, expected::getDouble), it.columns, 1e-9)
      }.onFailure {
        assertEquals(name, fixture.optString("error"), it.message)
      }
    }
  }

  @Test
  fun onlyDistancesChangeUnits() {
    val transform = ModelTransform.read(
      listOf(mapOf("translateX" to 30), mapOf("translateZ" to 40), mapOf("scale" to 3))
    )
    assertEquals(50.0, transform.distance, 1e-12)
    assertEquals(3.0, transform.scale, 1e-12)
    assertEquals(20.0, transform.columns(0.5)[14], 1e-12)
    assertEquals(3.0, transform.columns(0.5)[0], 1e-12)
  }
}
