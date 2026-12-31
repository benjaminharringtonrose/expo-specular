import ExpoModulesCore
import Metal
import UIKit

struct Label: Record, Equatable {
  @Field var text: String = ""
  @Field var color: UIColor?
  @Field var fontFamily: String?
  @Field var letterSpacing: Double = 0.08
  @Field var textAlign: String = "left"

  init() {}

  static func == (a: Label, b: Label) -> Bool {
    a.text == b.text && a.color == b.color && a.fontFamily == b.fontFamily
      && a.letterSpacing == b.letterSpacing && a.textAlign == b.textAlign
  }
}

/// Draws a label as a mask, which only stores how opaque each pixel is.
enum LabelTexture {
  private static let longestSide = 1024
  private static let levels = 4

  /// SceneKit can use a texture right away. From an image, it first makes one itself, and that takes
  /// longer than drawing the text.
  static func draw(_ label: Label, aspect: Double, device: MTLDevice) -> MTLTexture? {
    let width = longestSide
    let height = max(Int((Double(longestSide) / max(aspect, 1)).rounded()), 8)
    let description = MTLTextureDescriptor.texture2DDescriptor(
      pixelFormat: .a8Unorm, width: width, height: height, mipmapped: true)
    description.mipmapLevelCount = levels
    guard let texture = device.makeTexture(descriptor: description),
      let context = CGContext(
        data: nil, width: width, height: height, bitsPerComponent: 8, bytesPerRow: width,
        space: CGColorSpaceCreateDeviceGray(), bitmapInfo: CGImageAlphaInfo.alphaOnly.rawValue),
      let pixels = context.data?.bindMemory(to: UInt8.self, capacity: width * height)
    else { return nil }

    context.translateBy(x: 0, y: Double(height))
    context.scaleBy(x: 1, y: -1)
    UIGraphicsPushContext(context)
    draw(label, width: Double(width), height: Double(height))
    UIGraphicsPopContext()

    var (columns, rows) = (width, height)
    for level in 0..<levels {
      if level > 0 { halve(pixels, &columns, &rows) }
      texture.replace(
        region: MTLRegionMake2D(0, 0, columns, rows), mipmapLevel: level, withBytes: pixels,
        bytesPerRow: columns)
    }
    return texture
  }

  /// Every new pixel is the average of four, and comes at or before the first of them. So this needs
  /// no second picture.
  private static func halve(
    _ pixels: UnsafeMutablePointer<UInt8>, _ width: inout Int, _ height: inout Int
  ) {
    let (columns, rows) = (width / 2, height / 2)
    for row in 0..<rows {
      let top = pixels + row * 2 * width
      let bottom = top + width
      let target = pixels + row * columns
      for column in 0..<columns {
        let x = column * 2
        let sum = Int(top[x]) + Int(top[x + 1]) + Int(bottom[x]) + Int(bottom[x + 1])
        target[column] = UInt8((sum + 2) / 4)
      }
    }
    (width, height) = (columns, rows)
  }

  private static func draw(_ label: Label, width: Double, height: Double) {
    // Fill the height, then shrink long texts until they fit the width.
    var text = attributed(label, fontSize: height * 0.72)
    let natural = lineWidth(text, label: label, fontSize: height * 0.72)
    let available = width * 0.98
    if natural > available {
      text = attributed(label, fontSize: height * 0.72 * available / natural)
    }
    let bounds = text.size()
    let used = min(natural, available)
    let left: Double
    switch label.textAlign {
    case "center": left = (width - used) / 2
    case "right": left = width - used - width * 0.01
    default: left = width * 0.01
    }
    text.draw(at: CGPoint(x: left, y: (height - bounds.height) / 2))
  }

  private static func attributed(
    _ label: Label, fontSize: Double
  ) -> NSAttributedString {
    NSAttributedString(
      string: label.text,
      attributes: [
        .font: font(label.fontFamily, size: fontSize),
        .foregroundColor: UIColor.white,
        .kern: label.letterSpacing * fontSize,
      ])
  }

  /// Without the space that `kern` adds after the last letter.
  private static func lineWidth(
    _ text: NSAttributedString, label: Label, fontSize: Double
  ) -> Double {
    max(text.size().width - label.letterSpacing * fontSize, 1)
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
