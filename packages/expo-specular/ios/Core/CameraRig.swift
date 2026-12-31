import Foundation

/// Where the camera stands so the model keeps its size on screen while the perspective changes.
///
/// `CameraRig.kt` is the same code in Kotlin. Change both together.
public struct CameraRig: Equatable, Sendable {
  static let halfAngle = Double.pi / 12
  /// How much perspective is left when flat. Zero would put the camera infinitely far away.
  static let flatPerspective = 0.02

  /// From the center of the model.
  public let distance: Double
  public let verticalFieldOfViewDegrees: Double
  public let near: Double
  public let far: Double
  /// How much fits in the view from top to bottom, at the center of the model.
  public let viewHeight: Double

  /// - Parameters:
  ///   - fill: How much of the view the front of the model takes up, from 0 to 1.
  ///   - aspect: Width of the view divided by its height.
  ///   - scale: How much bigger the app makes the model.
  ///   - shift: How far the app moves the model, as a fraction of the height of the view.
  public init(
    width: Double, height: Double, depth: Double, aspect: Double, fill: Double, flatness: Double,
    scale: Double = 1, shift: Double = 0
  ) {
    let halfHeight = max(height / 2, width / 2 / max(aspect, 0.001)) / min(max(fill, 0.01), 1)
    let perspective = 1 + (Self.flatPerspective - 1) * min(max(flatness, 0), 1)
    let slope = tan(Self.halfAngle) * perspective
    let radius = max((width * width + height * height + depth * depth).squareRoot() / 2, 1e-6)
    distance = max(halfHeight, 1e-6) / slope
    verticalFieldOfViewDegrees = 2 * atan(slope) * 180 / .pi
    viewHeight = 2 * max(halfHeight, 1e-6)
    let reach = radius * 1.5 * max(scale, 1) + shift * viewHeight
    near = max(distance - reach, distance * 0.01)
    far = distance + reach
  }
}
