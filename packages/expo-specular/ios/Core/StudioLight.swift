import Foundation

/// A small photo studio, drawn in code: soft boxes in a dim room. Shiny surfaces need something to
/// reflect, and this way neither platform has to ship an image.
///
/// `StudioLight.kt` is the same code in Kotlin. Change both together.
public enum StudioLight {
  public static let width = 256
  public static let height = 128

  private struct SoftBox {
    let azimuth, elevation, halfWidth, halfHeight, brightness: Double
  }

  // Degrees. Azimuth 0 is behind the camera, where the front of the model looks.
  private static let boxes = [
    SoftBox(azimuth: 0, elevation: 62, halfWidth: 70, halfHeight: 16, brightness: 5),
    SoftBox(azimuth: -52, elevation: 12, halfWidth: 13, halfHeight: 38, brightness: 4),
    SoftBox(azimuth: 58, elevation: 8, halfWidth: 7, halfHeight: 42, brightness: 3),
    SoftBox(azimuth: 180, elevation: 25, halfWidth: 45, halfHeight: 22, brightness: 3),
  ]

  /// Linear brightness, row by row from the top. The middle column is azimuth 0.
  public static func pixels() -> [Float] {
    var result = [Float]()
    result.reserveCapacity(width * height)
    for row in 0..<height {
      let elevation = 90 - (Double(row) + 0.5) / Double(height) * 180
      for column in 0..<width {
        let azimuth = (Double(column) + 0.5) / Double(width) * 360 - 180
        result.append(Float(brightness(azimuth: azimuth, elevation: elevation)))
      }
    }
    return result
  }

  static func brightness(azimuth: Double, elevation: Double) -> Double {
    var total = 0.22 + 0.33 * (elevation + 90) / 180
    for box in boxes {
      var turn = abs(azimuth - box.azimuth)
      if turn > 180 { turn = 360 - turn }
      let across = edge(turn, box.halfWidth)
      let along = edge(abs(elevation - box.elevation), box.halfHeight)
      total += box.brightness * across * along
    }
    return total
  }

  /// 1 inside the box, 0 outside, with a soft border.
  private static func edge(_ offset: Double, _ half: Double) -> Double {
    let t = min(max((half + 5 - offset) / 10, 0), 1)
    return t * t * (3 - 2 * t)
  }
}
