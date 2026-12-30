import ExpoModulesCore
import UIKit

struct NameStyle: Record {
  @Field var color: UIColor?
  @Field var fontFamily: String?
  @Field var letterSpacing: Double = 0.08
  @Field var textAlign: String = "left"

  init() {}
}

/// Draws the name as a mask: white letters on nothing.
enum NameTexture {
  private static let longestSide = 1024.0

  static func draw(_ name: String, style: NameStyle, aspect: Double) -> CGImage? {
    let width = longestSide
    let height = max((longestSide / max(aspect, 1)).rounded(), 8)
    let format = UIGraphicsImageRendererFormat()
    format.scale = 1
    format.opaque = false
    format.preferredRange = .standard
    let size = CGSize(width: width, height: height)

    return UIGraphicsImageRenderer(size: size, format: format).image { _ in
      // Fill the height, then shrink long names until they fit the width.
      var text = attributed(name, style: style, fontSize: height * 0.72)
      let natural = lineWidth(text, style: style, fontSize: height * 0.72)
      let available = width * 0.98
      if natural > available {
        text = attributed(name, style: style, fontSize: height * 0.72 * available / natural)
      }
      let bounds = text.size()
      let used = min(natural, available)
      let left: Double
      switch style.textAlign {
      case "center": left = (width - used) / 2
      case "right": left = width - used - width * 0.01
      default: left = width * 0.01
      }
      text.draw(at: CGPoint(x: left, y: (height - bounds.height) / 2))
    }.cgImage
  }

  private static func attributed(
    _ name: String, style: NameStyle, fontSize: Double
  ) -> NSAttributedString {
    NSAttributedString(
      string: name,
      attributes: [
        .font: font(style.fontFamily, size: fontSize),
        .foregroundColor: UIColor.white,
        .kern: style.letterSpacing * fontSize,
      ])
  }

  /// Without the space that `kern` adds after the last letter.
  private static func lineWidth(
    _ text: NSAttributedString, style: NameStyle, fontSize: Double
  ) -> Double {
    max(text.size().width - style.letterSpacing * fontSize, 1)
  }

  private static func font(_ family: String?, size: Double) -> UIFont {
    if let family {
      // expo-font registers its names as families.
      let name = UIFont.fontNames(forFamilyName: family).first ?? family
      if let font = UIFont(name: name, size: size) { return font }
    }
    return .systemFont(ofSize: size, weight: .medium)
  }
}
