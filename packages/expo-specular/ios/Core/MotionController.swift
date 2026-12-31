import Foundation

public enum MotionMode: String, CaseIterable, Sendable {
  case idle
  case spinning
  case flat
  case manual
}

public struct Pose: Equatable, Sendable {
  /// Rotation around the vertical axis, in radians. Zero faces the camera.
  public var yaw: Double
  /// Rotation around the horizontal axis, in radians.
  public var pitch: Double
  /// 0 is full perspective, 1 looks like a flat picture.
  public var flatness: Double
}

/// Decides how the model is turned at every moment. It knows nothing about rendering.
///
/// `MotionController.kt` is the same code in Kotlin. Change both together:
/// `fixtures/motion.json` holds them to the same numbers.
public final class MotionController {
  static let timeStep = 1.0 / 240
  static let longestFrame = 0.1
  static let pitchLimit = Double.pi / 4
  static let turnStiffness = 9.0
  static let flattenStiffness = 10.0
  static let spinResponse = 3.0
  static let swayResponse = 4.0
  static let momentum = 0.2

  public private(set) var mode: MotionMode
  /// Radians per second.
  public var spinSpeed = Double.pi / 2
  /// Turns off the sway and the endless spin. Transitions the app asks for still run.
  public var reduceMotion = false
  /// While idle, a dragged model stays exactly where it is let go instead of turning back.
  public var staysPut = false {
    didSet {
      if isHeld && !staysPut { letGo() }
    }
  }

  private var yaw = 0.0
  private var yawVelocity = 0.0
  private var pitch = 0.0
  private var pitchVelocity = 0.0
  private var flatness: Double
  private var flatnessVelocity = 0.0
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
  /// The pose one step before `latest`.
  private var earlier: Pose

  /// Starts already settled in `mode`.
  public init(mode: MotionMode = .idle) {
    self.mode = mode
    flatness = mode == .flat ? 1 : 0
    earlier = Pose(yaw: 0, pitch: 0, flatness: flatness)
  }

  /// Frames rarely end exactly on a step. Without going part of the way to the last one, some frames
  /// would move a step more than others, and that looks uneven.
  public var pose: Pose {
    let latest = latest
    let part = leftover / Self.timeStep
    return Pose(
      yaw: earlier.yaw + (latest.yaw - earlier.yaw) * part,
      pitch: earlier.pitch + (latest.pitch - earlier.pitch) * part,
      flatness: earlier.flatness + (latest.flatness - earlier.flatness) * part
    )
  }

  private var latest: Pose {
    Pose(
      yaw: yaw + swayWeight * 0.07 * sin(2 * .pi * swayTime / 6),
      pitch: pitch + swayWeight * 0.035 * sin(2 * .pi * swayTime / 4.3),
      flatness: min(max(flatness, 0), 1)
    )
  }

  /// True when nothing will move until the next call, so drawing can stop.
  public var isResting: Bool { (!canDrag || isHeld) && !isTransitioning }

  /// True when the model only sways. That is so slow that fewer frames look the same.
  public var isCalm: Bool {
    mode == .idle && !isDragging && !isTransitioning
      && abs(yaw - restYaw) < 0.01 && abs(yawVelocity) < 0.01
      && abs(pitch - restPitch) < 0.01 && abs(pitchVelocity) < 0.01
  }

  /// The other modes hold the model still at the front.
  public var canDrag: Bool { mode == .idle || mode == .spinning }

  public func setMode(_ next: MotionMode) {
    guard next != mode else { return }
    mode = next
    isTransitioning = true
    isHeld = false
    restYaw = nearestYaw(multipleOf: 2 * .pi)
    restPitch = nearest(pitch, multipleOf: 2 * .pi)
    if !canDrag {
      isDragging = false
    }
    if next == .spinning {
      spinDirection = yawVelocity < -0.1 ? -1 : 1
    }
  }

  /// Returns false when the current mode doesn't allow dragging.
  @discardableResult
  public func beginDrag() -> Bool {
    guard canDrag else { return false }
    // Keep the sway where it is now, so the model doesn't jump under the finger.
    let current = pose
    yaw = current.yaw
    pitch = current.pitch
    swayWeight = 0
    swayTime = 0
    yawVelocity = 0
    pitchVelocity = 0
    isDragging = true
    isUpsideDown = cos(pitch) < 0
    isHeld = false
    earlier = latest
    return true
  }

  public func drag(yaw deltaYaw: Double, pitch deltaPitch: Double) {
    guard isDragging else { return }
    // Turning an upside down model the usual way would move it against the finger.
    yaw += isUpsideDown ? -deltaYaw : deltaYaw
    pitch = limited(pitch + deltaPitch, from: pitch)
    earlier = latest
  }

  /// Velocities are in radians per second.
  public func endDrag(yawVelocity: Double, pitchVelocity: Double) {
    guard isDragging else { return }
    isDragging = false
    if staysPut && mode == .idle {
      isHeld = true
      return
    }
    self.yawVelocity = isUpsideDown ? -yawVelocity : yawVelocity
    self.pitchVelocity = pitchVelocity
    // Rest on the front or the back, whichever the throw was heading for.
    restYaw = nearestYaw(multipleOf: .pi)
    restPitch = nearest(pitch, multipleOf: 2 * .pi)
    if abs(self.yawVelocity) > 0.5 {
      spinDirection = self.yawVelocity < 0 ? -1 : 1
    }
  }

  /// Moves time forward. Returns true once, when the change to the current mode has finished.
  public func advance(by seconds: Double) -> Bool {
    leftover += min(max(seconds, 0), Self.longestFrame)
    var finished = false
    // Fixed steps give the same motion at 60 and 120 frames per second.
    while leftover >= Self.timeStep {
      leftover -= Self.timeStep
      earlier = latest
      step()
      finished = finishIfSettled() || finished
    }
    return finished
  }

  private func step() {
    let dt = Self.timeStep
    if !isDragging && !isHeld {
      if mode == .spinning && !reduceMotion {
        yawVelocity += (spinDirection * spinSpeed - yawVelocity) * Self.spinResponse * dt
        yaw += yawVelocity * dt
      } else {
        spring(&yaw, &yawVelocity, to: restYaw, stiffness: Self.turnStiffness)
      }
      let before = pitch
      spring(&pitch, &pitchVelocity, to: restPitch, stiffness: Self.turnStiffness)
      pitch = limited(pitch, from: before)
    }
    spring(
      &flatness, &flatnessVelocity, to: mode == .flat ? 1 : 0, stiffness: Self.flattenStiffness)

    let sways = mode == .idle && !isDragging && !isHeld && !reduceMotion
    swayWeight += ((sways ? 1 : 0) - swayWeight) * Self.swayResponse * dt
    if sways {
      swayTime += dt
    } else if swayWeight < 0.0001 {
      swayWeight = 0
      swayTime = 0
    }
  }

  private func finishIfSettled() -> Bool {
    guard isTransitioning, !isDragging else { return false }
    let pitchSettled = isHeld || (abs(pitch - restPitch) < 0.002 && abs(pitchVelocity) < 0.01)
    let flatnessSettled =
      abs(flatness - (mode == .flat ? 1 : 0)) < 0.001 && abs(flatnessVelocity) < 0.01
    let yawSettled: Bool
    if mode == .spinning && !reduceMotion {
      yawSettled = abs(yawVelocity - spinDirection * spinSpeed) <= 0.02 * abs(spinSpeed)
    } else {
      yawSettled = isHeld || (abs(yaw - restYaw) < 0.002 && abs(yawVelocity) < 0.01)
    }
    guard pitchSettled, flatnessSettled, yawSettled else { return false }

    if !canDrag {
      guard swayWeight < 0.001 else { return false }
      yaw = restYaw
      yawVelocity = 0
      pitch = 0
      pitchVelocity = 0
      restPitch = 0
      flatness = mode == .flat ? 1 : 0
      flatnessVelocity = 0
      swayWeight = 0
      swayTime = 0
      earlier = latest
    }
    isTransitioning = false
    return true
  }

  private func letGo() {
    isHeld = false
    restYaw = nearestYaw(multipleOf: .pi)
    restPitch = nearest(pitch, multipleOf: 2 * .pi)
  }

  /// A model that stays put can go all the way around. Turning `staysPut` off can leave it tilted
  /// further than the limit, and then it isn't pulled back at once.
  private func limited(_ next: Double, from current: Double) -> Double {
    if staysPut && mode == .idle { return next }
    let limit = max(Self.pitchLimit, abs(current - restPitch))
    return min(max(next, restPitch - limit), restPitch + limit)
  }

  private func nearestYaw(multipleOf turn: Double) -> Double {
    nearest(yaw + yawVelocity * Self.momentum, multipleOf: turn)
  }

  private func nearest(_ angle: Double, multipleOf turn: Double) -> Double {
    // floor(x + 0.5) because Swift and Kotlin round halves differently.
    floor(angle / turn + 0.5) * turn
  }

  /// A critically damped spring: as fast as possible without overshooting.
  private func spring(
    _ value: inout Double, _ velocity: inout Double, to target: Double, stiffness: Double
  ) {
    let acceleration = stiffness * stiffness * (target - value) - 2 * stiffness * velocity
    velocity += acceleration * Self.timeStep
    value += velocity * Self.timeStep
  }
}
