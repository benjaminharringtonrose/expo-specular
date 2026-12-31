import ExpoModulesCore
import SceneKit
import UIKit

final class SpecularView: ExpoView, UIGestureRecognizerDelegate {
  /// A label that is on the model, and what that part looked like before.
  private struct DrawnLabel {
    let label: Label
    let surface: SCNNode?
    let original: SCNGeometry?
  }

  private let onLoad = EventDispatcher()
  private let onError = EventDispatcher()
  private let onTransitionEnd = EventDispatcher()

  var modelUri: URL?
  /// By the name of the part of the model they go on.
  var labels = [String: Label]()
  var mode = MotionMode.idle
  var spinSpeed = Double.pi / 2
  var fill = 0.8
  var gestureEnabled = true
  var staysPut = false
  /// Applied on top of what the mode does.
  var modelTransform = [[String: Any]]() { didSet { readTransform() } }

  private let sceneView = SCNView(frame: .zero)
  private let pivot = SCNNode()
  private let cameraNode = SCNNode()
  private let camera = SCNCamera()
  private lazy var pan = UIPanGestureRecognizer(target: self, action: #selector(didPan))

  private var motion = MotionController()
  private var ownTransform = ModelTransform.identity
  private var transformProblem: String?
  private var loadedUri: URL?
  private var model: SCNNode?
  private var modelSize = SIMD3<Float>.zero
  private var drawnLabels = [String: DrawnLabel]()
  private var frameIsStale = true
  private var displayLink: CADisplayLink?
  private var lastFrame: CFTimeInterval?

  required init(appContext: AppContext? = nil) {
    super.init(appContext: appContext)
    clipsToBounds = true

    let scene = SCNScene()
    scene.lightingEnvironment.contents = StudioEnvironment.makeImage()
    camera.projectionDirection = .vertical
    cameraNode.camera = camera
    scene.rootNode.addChildNode(cameraNode)
    scene.rootNode.addChildNode(pivot)

    sceneView.scene = scene
    sceneView.pointOfView = cameraNode
    sceneView.antialiasingMode = .multisampling4X
    sceneView.backgroundColor = .clear
    sceneView.isOpaque = false
    sceneView.isUserInteractionEnabled = false
    addSubview(sceneView)

    pan.delegate = self
    pan.maximumNumberOfTouches = 1
    addGestureRecognizer(pan)

    NotificationCenter.default.addObserver(
      self, selector: #selector(readReduceMotion),
      name: UIAccessibility.reduceMotionStatusDidChangeNotification, object: nil)
    readReduceMotion()
  }

  override func layoutSubviews() {
    super.layoutSubviews()
    sceneView.frame = bounds
    frameIsStale = true
  }

  override func didMoveToWindow() {
    super.didMoveToWindow()
    // The display link keeps this view alive, so it only runs while the view is on screen.
    displayLink?.invalidate()
    displayLink = nil
    lastFrame = nil
    guard window != nil else { return }
    let link = CADisplayLink(target: self, selector: #selector(frameWillStart))
    link.add(to: .main, forMode: .common)
    displayLink = link
  }

  func propsDidUpdate() {
    pan.isEnabled = gestureEnabled
    motion.spinSpeed = spinSpeed
    motion.staysPut = staysPut
    frameIsStale = true
    if modelUri != loadedUri {
      // The new labels are for the new model, not for the one that is leaving.
      load()
    } else if model != nil {
      motion.setMode(mode)
      drawLabels()
    }
  }

  private func readTransform() {
    do {
      ownTransform = try ModelTransform(modelTransform)
      transformProblem = nil
    } catch {
      // Keeps the last good one. This can happen every frame, so it's only reported once.
      let message = (error as? ModelTransform.Unreadable)?.message ?? error.localizedDescription
      if message != transformProblem { onError(["message": message]) }
      transformProblem = message
    }
  }

  @objc private func readReduceMotion() {
    motion.reduceMotion = UIAccessibility.isReduceMotionEnabled
  }

  // MARK: Model

  private func load() {
    loadedUri = modelUri
    model?.removeFromParentNode()
    model = nil
    guard let url = modelUri else { return }

    DispatchQueue.global(qos: .userInitiated).async {
      let result = Result { try SCNScene(url: url).rootNode }
      DispatchQueue.main.async { [weak self] in
        // Another model may have been asked for in the meantime.
        guard let self, self.modelUri == url else { return }
        switch result {
        case .success(let node):
          self.show(node)
        case .failure(let error):
          self.onError([
            "message": "The model could not be opened: \(error.localizedDescription)"
          ])
        }
      }
    }
  }

  private func show(_ root: SCNNode) {
    let node = SCNNode()
    for child in root.childNodes {
      node.addChildNode(child)
    }
    let (low, high) = node.boundingBox
    let size = simd_float3(high) - simd_float3(low)
    guard simd_length(size) > 0 else {
      onError(["message": "The model has nothing to show."])
      return
    }
    // Turn around the middle of the model, wherever its own origin is.
    node.simdPosition = -(simd_float3(low) + simd_float3(high)) / 2
    node.enumerateHierarchy { child, _ in
      for material in child.geometry?.materials ?? [] {
        material.keepSharpWhenTilted()
      }
    }
    modelSize = size
    pivot.addChildNode(node)
    model = node

    // The first mode is where the model starts, not a transition.
    motion = MotionController(mode: mode)
    motion.spinSpeed = spinSpeed
    motion.staysPut = staysPut
    readReduceMotion()
    drawnLabels = [:]
    frameIsStale = true
    drawLabels()
    update(after: 0)
    onLoad()
  }

  /// Only touches the labels that changed.
  private func drawLabels() {
    guard let model else { return }
    for (part, drawn) in drawnLabels where labels[part] != drawn.label {
      drawn.surface?.geometry = drawn.original
      drawn.surface?.isHidden = false
      drawnLabels[part] = nil
    }
    for (part, label) in labels where drawnLabels[part] == nil {
      let surface = model.childNode(withName: part, recursively: true)?.firstWithGeometry()
      drawnLabels[part] = DrawnLabel(label: label, surface: surface, original: surface?.geometry)
      if let surface {
        draw(label, on: surface, called: part)
      } else if !label.text.isEmpty {
        onError(["message": "The model has no part called \"\(part)\" to put a label on."])
      }
    }
  }

  private func draw(_ label: Label, on surface: SCNNode, called part: String) {
    surface.isHidden = label.text.isEmpty
    // Parts can share a geometry, and every label needs its own.
    guard !label.text.isEmpty, let geometry = surface.geometry?.copy() as? SCNGeometry else {
      return
    }
    let sides = surface.sides(in: pivot).sorted(by: >)
    let aspect = Double(sides[0] / max(sides[1], .ulpOfOne))
    guard let mask = LabelTexture.draw(label, aspect: aspect) else {
      onError(["message": "The label on \"\(part)\" could not be drawn."])
      return
    }
    let material = geometry.firstMaterial?.copy() as? SCNMaterial ?? SCNMaterial()
    material.lightingModel = .physicallyBased
    material.diffuse.contents = label.color ?? .white
    material.transparent.contents = mask
    material.transparencyMode = .aOne
    material.writesToDepthBuffer = false
    material.keepSharpWhenTilted()
    // Reflections are added even where a surface is transparent. Without skipping those pixels,
    // they show up as a faint box around the text.
    material.shaderModifiers = [
      .fragment: "if (_output.color.a < 0.02) { discard_fragment(); }"
    ]
    geometry.materials = [material]
    surface.geometry = geometry
  }

  // MARK: Every frame

  @objc private func frameWillStart(_ link: CADisplayLink) {
    let seconds = lastFrame.map { link.timestamp - $0 } ?? 0
    lastFrame = link.timestamp
    update(after: seconds)
  }

  private func update(after seconds: TimeInterval) {
    guard model != nil else { return }
    if motion.isResting && !frameIsStale { return }
    let finished = motion.advance(by: seconds)
    let pose = motion.pose
    frameIsStale = false

    let rig = CameraRig(
      width: Double(modelSize.x), height: Double(modelSize.y), depth: Double(modelSize.z),
      aspect: bounds.height > 0 ? bounds.width / bounds.height : 1,
      fill: fill, flatness: pose.flatness, scale: ownTransform.scale,
      shift: ownTransform.distance / max(bounds.height, 1))
    let turned =
      simd_quatf(angle: Float(pose.pitch), axis: [1, 0, 0])
      * simd_quatf(angle: Float(pose.yaw), axis: [0, 1, 0])
    let unitsPerPoint = rig.viewHeight / max(bounds.height, 1)
    pivot.simdTransform =
      simd_float4x4(columns: ownTransform.columns(unitsPerPoint: unitsPerPoint))
      * simd_float4x4(turned)
    cameraNode.simdPosition = [0, 0, Float(rig.distance)]
    camera.zNear = rig.near
    camera.zFar = rig.far
    camera.fieldOfView = rig.verticalFieldOfViewDegrees

    if finished {
      onTransitionEnd(["mode": motion.mode.rawValue])
    }
  }

  // MARK: Gesture

  override func gestureRecognizerShouldBegin(_ recognizer: UIGestureRecognizer) -> Bool {
    guard recognizer === pan else { return super.gestureRecognizerShouldBegin(recognizer) }
    guard model != nil, motion.canDrag else { return false }
    // Leave mostly vertical drags to a scroll view around this one.
    let velocity = pan.velocity(in: self)
    return abs(velocity.x) > abs(velocity.y) || !isInsideVerticalScroll
  }

  private var isInsideVerticalScroll: Bool {
    var ancestor = superview
    while let view = ancestor {
      if let scroll = view as? UIScrollView, scroll.isScrollEnabled,
        scroll.contentSize.height > scroll.bounds.height || scroll.alwaysBounceVertical
      {
        return true
      }
      ancestor = view.superview
    }
    return false
  }

  @objc private func didPan() {
    // Dragging across the whole view is half a turn.
    let turn = Double.pi / max(bounds.width, 1)
    switch pan.state {
    case .began:
      motion.beginDrag()
      pan.setTranslation(.zero, in: self)
    case .changed:
      let moved = pan.translation(in: self)
      motion.drag(yaw: moved.x * turn, pitch: moved.y * turn)
      pan.setTranslation(.zero, in: self)
    case .ended:
      let velocity = pan.velocity(in: self)
      motion.endDrag(yawVelocity: velocity.x * turn, pitchVelocity: velocity.y * turn)
      frameIsStale = true
    case .cancelled, .failed:
      motion.endDrag(yawVelocity: 0, pitchVelocity: 0)
      frameIsStale = true
    default:
      break
    }
  }
}

extension simd_float4x4 {
  fileprivate init(columns values: [Double]) {
    let v = values.map(Float.init)
    self.init(
      [v[0], v[1], v[2], v[3]], [v[4], v[5], v[6], v[7]], [v[8], v[9], v[10], v[11]],
      [v[12], v[13], v[14], v[15]])
  }
}

extension SCNNode {
  fileprivate func firstWithGeometry() -> SCNNode? {
    if geometry != nil { return self }
    for child in childNodes {
      if let found = child.firstWithGeometry() { return found }
    }
    return nil
  }

  /// The lengths of the three sides of this part, as big as they are inside `other`.
  fileprivate func sides(in other: SCNNode) -> [Float] {
    let (low, high) = geometry?.boundingBox ?? boundingBox
    let size = simd_float3(high) - simd_float3(low)
    let axes: [simd_float3] = [[size.x, 0, 0], [0, size.y, 0], [0, 0, size.z]]
    return axes.map { simd_length(simdConvertVector($0, to: other)) }
  }
}

extension SCNMaterial {
  fileprivate func keepSharpWhenTilted() {
    for property in [diffuse, metalness, roughness, normal, transparent] {
      property.mipFilter = .linear
      property.maxAnisotropy = 8
    }
  }
}
