package expo.modules.specular.core

import kotlin.math.PI
import kotlin.math.cos
import kotlin.math.sin
import kotlin.math.sqrt

/**
 * The app's own transform of the model, written like React Native's `transform` style.
 *
 * `ModelTransform.swift` is the same code in Swift. Change both together:
 * `fixtures/transforms.json` holds them to the same numbers.
 *
 * @property columns A 4 by 4 matrix, columns first. +Y is up and the last column is in points.
 */
class ModelTransform private constructor(val columns: DoubleArray) {
  class Unreadable(override val message: String) : Exception(message)

  /** How much bigger the model can get in any direction. */
  val scale: Double
    get() = maxOf(length(0), length(4), length(8))

  /** How far the model moves, in points. */
  val distance: Double
    get() = length(12)

  /** The same matrix with the last column in the units of the model. */
  fun columns(unitsPerPoint: Double) = DoubleArray(16) {
    if (it in 12..14) columns[it] * unitsPerPoint else columns[it]
  }

  private fun length(first: Int) =
    sqrt((first until first + 3).sumOf { columns[it] * columns[it] })

  companion object {
    private val unit = scaling(1.0, 1.0, 1.0)
    val identity = ModelTransform(unit)

    /** The steps apply from last to first, like they do in React Native. */
    fun read(steps: List<Map<String, Any?>>): ModelTransform {
      val result = steps.flatMap { it.entries }
        .fold(unit) { result, (name, value) -> multiply(result, matrix(name, value)) }
        .copyOf()
      // In React Native +Y is down. Flipping it before and after gives the same picture with +Y up.
      for (index in intArrayOf(1, 4, 6, 9, 13)) {
        result[index] = 0 - result[index]
      }
      return ModelTransform(result)
    }

    // region Reading

    private fun matrix(name: String, value: Any?): DoubleArray = when (name) {
      "rotate", "rotateZ" -> angle(name, value).let { (s, c) ->
        doubleArrayOf(c, s, 0.0, 0.0, -s, c, 0.0, 0.0, 0.0, 0.0, 1.0, 0.0, 0.0, 0.0, 0.0, 1.0)
      }

      "rotateX" -> angle(name, value).let { (s, c) ->
        doubleArrayOf(1.0, 0.0, 0.0, 0.0, 0.0, c, s, 0.0, 0.0, -s, c, 0.0, 0.0, 0.0, 0.0, 1.0)
      }

      "rotateY" -> angle(name, value).let { (s, c) ->
        doubleArrayOf(c, 0.0, -s, 0.0, 0.0, 1.0, 0.0, 0.0, s, 0.0, c, 0.0, 0.0, 0.0, 0.0, 1.0)
      }

      "scale" -> number(name, value).let { scaling(it, it, it) }

      "scaleX" -> scaling(number(name, value), 1.0, 1.0)

      "scaleY" -> scaling(1.0, number(name, value), 1.0)

      "scaleZ" -> scaling(1.0, 1.0, number(name, value))

      "translateX" -> moving(number(name, value), 0.0, 0.0)

      "translateY" -> moving(0.0, number(name, value), 0.0)

      "translateZ" -> moving(0.0, 0.0, number(name, value))

      "matrix" -> {
        val values = (value as? List<*>).orEmpty().map { number(name, it) }.toDoubleArray()
        val isPlain = values.size == 16 &&
          values[3] == 0.0 && values[7] == 0.0 && values[11] == 0.0 && values[15] == 1.0
        if (!isPlain) {
          throw Unreadable("\"matrix\" in modelTransform needs 16 numbers without perspective.")
        }
        values
      }

      else -> throw Unreadable("modelTransform doesn't support \"$name\".")
    }

    private fun number(name: String, value: Any?): Double =
      (value as? Number)?.toDouble()?.takeIf { it.isFinite() }
        ?: throw Unreadable("\"$name\" in modelTransform needs a number.")

    /** The sine and the cosine. */
    private fun angle(name: String, value: Any?): Pair<Double, Double> {
      val text = value as? String ?: ""
      val unit = mapOf("deg" to PI / 180, "rad" to 1.0)[text.takeLast(3)]
      val amount = text.dropLast(3).toDoubleOrNull()?.takeIf { it.isFinite() }
      if (unit == null || amount == null) {
        throw Unreadable(
          "\"$name\" in modelTransform needs an angle such as \"45deg\" or \"1.5rad\"."
        )
      }
      return sin(amount * unit) to cos(amount * unit)
    }

    // endregion
    // region Matrices

    private fun scaling(x: Double, y: Double, z: Double) =
      doubleArrayOf(x, 0.0, 0.0, 0.0, 0.0, y, 0.0, 0.0, 0.0, 0.0, z, 0.0, 0.0, 0.0, 0.0, 1.0)

    private fun moving(x: Double, y: Double, z: Double) =
      doubleArrayOf(1.0, 0.0, 0.0, 0.0, 0.0, 1.0, 0.0, 0.0, 0.0, 0.0, 1.0, 0.0, x, y, z, 1.0)

    private fun multiply(a: DoubleArray, b: DoubleArray) = DoubleArray(16) { index ->
      val column = index / 4 * 4
      val row = index % 4
      a[row] * b[column] + a[row + 4] * b[column + 1] + a[row + 8] * b[column + 2] +
        a[row + 12] * b[column + 3]
    }

    // endregion
  }
}
