package expo.modules.specular.core

import kotlin.math.PI
import kotlin.math.abs
import kotlin.math.cos
import kotlin.math.floor
import kotlin.math.max
import kotlin.math.sin

enum class MotionMode { IDLE, SPINNING, FLAT, MANUAL }

/**
 * @property yaw Rotation around the vertical axis, in radians. Zero faces the camera.
 * @property pitch Rotation around the horizontal axis, in radians.
 * @property flatness 0 is full perspective, 1 looks like a flat picture.
 */
data class Pose(val yaw: Double, val pitch: Double, val flatness: Double)

/**
 * Decides how the model is turned at every moment. It knows nothing about rendering.
 *
 * `MotionController.swift` is the same code in Swift. Change both together:
 * `fixtures/motion.json` holds them to the same numbers.
 *
 * Starts already settled in [mode].
 */
class MotionController(mode: MotionMode = MotionMode.IDLE) {
  var mode = mode
    private set

  /** Radians per second. */
  var spinSpeed = PI / 2

  /** Turns off the sway and the endless spin. Transitions the app asks for still run. */
  var reduceMotion = false

  /** While idle, a dragged model stays exactly where it is let go instead of turning back. */
  var staysPut = false
    set(value) {
      field = value
      if (isHeld && !value) letGo()
    }

  private class Spring(var value: Double) {
    var velocity = 0.0

    /** Critically damped: as fast as possible without overshooting. */
    fun step(target: Double, stiffness: Double) {
      val acceleration = stiffness * stiffness * (target - value) - 2 * stiffness * velocity
      velocity += acceleration * TIME_STEP
      value += velocity * TIME_STEP
    }
  }

  private val yaw = Spring(0.0)
  private val pitch = Spring(0.0)
  private val flatness = Spring(if (mode == MotionMode.FLAT) 1.0 else 0.0)
  private var restYaw = 0.0
  private var restPitch = 0.0
  private var spinDirection = 1.0
  private var swayWeight = 0.0
  private var swayTime = 0.0
  private var leftover = 0.0
  private var isDragging = false
  private var isUpsideDown = false
  private var isTransitioning = false
  private var isHeld = false

  /**
   * Frames rarely end exactly on a step. Without going part of the way to the last one, some frames
   * would move a step more than others, and that looks uneven.
   */
  val pose: Pose
    get() {
      val latest = latest
      val part = leftover / TIME_STEP
      return Pose(
        yaw = earlier.yaw + (latest.yaw - earlier.yaw) * part,
        pitch = earlier.pitch + (latest.pitch - earlier.pitch) * part,
        flatness = earlier.flatness + (latest.flatness - earlier.flatness) * part
      )
    }

  private val latest: Pose
    get() = Pose(
      yaw = yaw.value + swayWeight * 0.07 * sin(2 * PI * swayTime / 6),
      pitch = pitch.value + swayWeight * 0.035 * sin(2 * PI * swayTime / 4.3),
      flatness = flatness.value.coerceIn(0.0, 1.0)
    )

  /** The pose one step before `latest`. */
  private var earlier = latest

  /** True when nothing will move until the next call, so drawing can stop. */
  val isResting: Boolean
    get() = (!canDrag || isHeld) && !isTransitioning

  /** True when the model only sways. That is so slow that fewer frames look the same. */
  val isCalm: Boolean
    get() = mode == MotionMode.IDLE && !isDragging && !isTransitioning &&
      abs(yaw.value - restYaw) < 0.01 && abs(yaw.velocity) < 0.01 &&
      abs(pitch.value - restPitch) < 0.01 && abs(pitch.velocity) < 0.01

  /** The other modes hold the model still at the front. */
  val canDrag: Boolean
    get() = mode == MotionMode.IDLE || mode == MotionMode.SPINNING

  private val isSpinning: Boolean
    get() = mode == MotionMode.SPINNING && !reduceMotion

  private val flatnessTarget: Double
    get() = if (mode == MotionMode.FLAT) 1.0 else 0.0

  fun setMode(next: MotionMode) {
    if (next == mode) return
    mode = next
    isTransitioning = true
    isHeld = false
    restYaw = nearestYaw(2 * PI)
    restPitch = nearest(pitch.value, 2 * PI)
    if (!canDrag) {
      isDragging = false
    }
    if (next == MotionMode.SPINNING) {
      spinDirection = if (yaw.velocity < -0.1) -1.0 else 1.0
    }
  }

  /** Returns false when the current mode doesn't allow dragging. */
  fun beginDrag(): Boolean {
    if (!canDrag) return false
    // Keep the sway where it is now, so the model doesn't jump under the finger.
    val current = pose
    yaw.value = current.yaw
    pitch.value = current.pitch
    swayWeight = 0.0
    swayTime = 0.0
    yaw.velocity = 0.0
    pitch.velocity = 0.0
    isDragging = true
    isUpsideDown = cos(pitch.value) < 0
    isHeld = false
    earlier = latest
    return true
  }

  fun drag(deltaYaw: Double, deltaPitch: Double) {
    if (!isDragging) return
    // Turning an upside down model the usual way would move it against the finger.
    yaw.value += if (isUpsideDown) -deltaYaw else deltaYaw
    pitch.value = limited(pitch.value + deltaPitch, pitch.value)
    earlier = latest
  }

  /** Velocities are in radians per second. */
  fun endDrag(yawVelocity: Double, pitchVelocity: Double) {
    if (!isDragging) return
    isDragging = false
    if (staysPut && mode == MotionMode.IDLE) {
      isHeld = true
      return
    }
    yaw.velocity = if (isUpsideDown) -yawVelocity else yawVelocity
    pitch.velocity = pitchVelocity
    // Rest on the front or the back, whichever the throw was heading for.
    restYaw = nearestYaw(PI)
    restPitch = nearest(pitch.value, 2 * PI)
    if (abs(yaw.velocity) > 0.5) {
      spinDirection = if (yaw.velocity < 0) -1.0 else 1.0
    }
  }

  /** Moves time forward. Returns true once, when the change to the current mode has finished. */
  fun advance(seconds: Double): Boolean {
    leftover += seconds.coerceIn(0.0, LONGEST_FRAME)
    var finished = false
    // Fixed steps give the same motion at 60 and 120 frames per second.
    while (leftover >= TIME_STEP) {
      leftover -= TIME_STEP
      earlier = latest
      step()
      finished = finishIfSettled() || finished
    }
    return finished
  }

  private fun step() {
    if (!isDragging && !isHeld) {
      if (isSpinning) {
        yaw.velocity += (spinDirection * spinSpeed - yaw.velocity) * SPIN_RESPONSE * TIME_STEP
        yaw.value += yaw.velocity * TIME_STEP
      } else {
        yaw.step(restYaw, TURN_STIFFNESS)
      }
      val before = pitch.value
      pitch.step(restPitch, TURN_STIFFNESS)
      pitch.value = limited(pitch.value, before)
    }
    flatness.step(flatnessTarget, FLATTEN_STIFFNESS)

    val sways = mode == MotionMode.IDLE && !isDragging && !isHeld && !reduceMotion
    swayWeight += ((if (sways) 1.0 else 0.0) - swayWeight) * SWAY_RESPONSE * TIME_STEP
    if (sways) {
      swayTime += TIME_STEP
    } else if (swayWeight < 0.0001) {
      swayWeight = 0.0
      swayTime = 0.0
    }
  }

  private fun finishIfSettled(): Boolean {
    if (!isTransitioning || isDragging) return false
    val pitchSettled = isHeld || (abs(pitch.value - restPitch) < 0.002 && abs(pitch.velocity) < 0.01)
    val flatnessSettled =
      abs(flatness.value - flatnessTarget) < 0.001 && abs(flatness.velocity) < 0.01
    val yawSettled = if (isSpinning) {
      abs(yaw.velocity - spinDirection * spinSpeed) <= 0.02 * abs(spinSpeed)
    } else {
      isHeld || (abs(yaw.value - restYaw) < 0.002 && abs(yaw.velocity) < 0.01)
    }
    if (!pitchSettled || !flatnessSettled || !yawSettled) return false

    if (!canDrag) {
      if (swayWeight >= 0.001) return false
      yaw.value = restYaw
      yaw.velocity = 0.0
      pitch.value = 0.0
      pitch.velocity = 0.0
      restPitch = 0.0
      flatness.value = flatnessTarget
      flatness.velocity = 0.0
      swayWeight = 0.0
      swayTime = 0.0
      earlier = latest
    }
    isTransitioning = false
    return true
  }

  private fun letGo() {
    isHeld = false
    restYaw = nearestYaw(PI)
    restPitch = nearest(pitch.value, 2 * PI)
  }

  /**
   * A model that stays put can go all the way around. Turning [staysPut] off can leave it tilted
   * further than the limit, and then it isn't pulled back at once.
   */
  private fun limited(next: Double, current: Double): Double {
    if (staysPut && mode == MotionMode.IDLE) return next
    val limit = max(PITCH_LIMIT, abs(current - restPitch))
    return next.coerceIn(restPitch - limit, restPitch + limit)
  }

  // floor(x + 0.5) because Swift and Kotlin round halves differently.
  private fun nearest(angle: Double, turn: Double) = floor(angle / turn + 0.5) * turn

  private fun nearestYaw(turn: Double) = nearest(yaw.value + yaw.velocity * MOMENTUM, turn)

  private companion object {
    const val TIME_STEP = 1.0 / 240
    const val LONGEST_FRAME = 0.1
    const val PITCH_LIMIT = PI / 4
    const val TURN_STIFFNESS = 9.0
    const val FLATTEN_STIFFNESS = 10.0
    const val SPIN_RESPONSE = 3.0
    const val SWAY_RESPONSE = 4.0
    const val MOMENTUM = 0.2
  }
}
