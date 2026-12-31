import ExpoModulesCore
import SceneKit
import UIKit

final class SpecularView: ExpoView, UIGestureRecognizerDelegate {
  /// A part of the model with a label on it. Without a surface, the model has no such part.
  private final class LabeledPart {
    let surface: SCNNode?
    let original: SCNGeometry?
    var label: Label?
    /// Only made once, because a new one makes SceneKit prepare the part again.
    var material: SCNMaterial?
    var aspect = 1.0

    init(surface: SCNNode?) {
      self.surface = surface
      original = surface?.geometry
    }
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
  private let scene = SCNScene()
  private let pivot = SCNNode()
  private let cameraNode = SCNNode()
  private let camera = SCNCamera()
  private lazy var pan = UIPanGestureRecognizer(target: self, action: #selector(didPan))

  private var motion = MotionController()
  private var ownTransform = ModelTransform.identity
  private var transformProblem: String?
  private var loadedUri: URL?
  private var loadNumber = 0
  private var model: SCNNode?
  private var isModelReady = false
  private var modelSize = SIMD3<Float>.zero
  private var labeledParts = [String: LabeledPart]()
  private var frameIsStale = true
  private var displayLink: CADisplayLink?
  private var lastFrame: CFTimeInterval?
  private var isSeen = true
  private var lastLook: CFTimeInterval = 0

  required init(appContext: AppContext? = nil) {
    super.init(appContext: appContext)
    clipsToBounds = true

    scene.lightingEnvironment.contents = StudioEnvironment.makeImage()
    camera.projectionDirection = .vertical
    cameraNode.camera = camera
    scene.rootNode.addChildNode(cameraNode)
    scene.rootNode.addChildNode(pivot)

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
    redraw()
  }

  override func didMoveToWindow() {
    super.didMoveToWindow()
    // The display link keeps this view alive, so it only runs while the view is on screen.
    displayLink?.invalidate()
    displayLink = nil
    lastFrame = nil
    lastLook = 0
    guard window != nil else { return }
    let link = CADisplayLink(target: self, selector: #selector(frameWillStart))
    link.add(to: .main, forMode: .common)
    displayLink = link
    redraw()
  }

  func propsDidUpdate() {
    pan.isEnabled = gestureEnabled
    motion.spinSpeed = spinSpeed
    motion.staysPut = staysPut
    if modelUri != loadedUri {
      // The new labels are for the new model, not for the one that is leaving.
      load()
    } else if isModelReady {
      motion.setMode(mode)
      drawLabels()
    }
    redraw()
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
    redraw()
  }

  // MARK: Model

  private func load() {
    loadedUri = modelUri
    loadNumber += 1
    let number = loadNumber
    model?.removeFromParentNode()
    model = nil
    isModelReady = false
    sceneView.scene = nil
    guard let url = modelUri else { return }

    DispatchQueue.global(qos: .userInitiated).async {
      let result = Result { try SCNScene(url: url).rootNode }
      DispatchQueue.main.async { [weak self] in
        // Another model may have been asked for in the meantime.
        guard let self, self.loadNumber == number else { return }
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
    labeledParts = [:]
    drawLabels()

    // Drawing a new scene right away makes the whole app wait while SceneKit gets it ready.
    let number = loadNumber
    sceneView.prepare([scene]) { _ in
      DispatchQueue.main.async { [weak self] in
        guard let self, self.loadNumber == number else { return }
        self.start()
      }
    }
  }

  private func start() {
    isModelReady = true
    sceneView.scene = scene
    sceneView.pointOfView = cameraNode

    // The first mode is where the model starts, not a transition.
    motion = MotionController(mode: mode)
    motion.spinSpeed = spinSpeed
    motion.staysPut = staysPut
    readReduceMotion()
    // Labels can have changed in the meantime.
    drawLabels()
    place()
    redraw()
    onLoad()
  }

  /// Only touches the labels that changed.
  private func drawLabels() {
    guard let model else { return }
    for (name, part) in labeledParts where labels[name] == nil {
      part.surface?.geometry = part.original
      part.surface?.isHidden = false
      labeledParts[name] = nil
    }
    for (name, label) in labels where labeledParts[name]?.label != label {
      let part =
        labeledParts[name]
        ?? LabeledPart(
          surface: model.childNode(withName: name, recursively: true)?.firstWithGeometry())
      labeledParts[name] = part
      part.label = label
      if let surface = part.surface {
        surface.isHidden = label.text.isEmpty
        if !label.text.isEmpty && !draw(label, on: part) {
          onError(["message": "The label on \"\(name)\" could not be drawn."])
        }
      } else if !label.text.isEmpty {
        onError(["message": "The model has no part called \"\(name)\" to put a label on."])
      }
    }
  }

  private func draw(_ label: Label, on part: LabeledPart) -> Bool {
    guard let material = part.material ?? makeMaterial(for: part),
      let device = sceneView.device,
      let mask = LabelTexture.draw(label, aspect: part.aspect, device: device)
    else { return false }
    material.diffuse.contents = label.color ?? .white
    material.transparent.contents = mask
    return true
  }

  private func makeMaterial(for part: LabeledPart) -> SCNMaterial? {
    // Parts can share a geometry, and every label needs its own.
    guard let surface = part.surface, let geometry = part.original?.copy() as? SCNGeometry else {
      return nil
    }
    let sides = surface.sides(in: pivot).sorted(by: >)
    part.aspect = Double(sides[0] / max(sides[1], .ulpOfOne))
    let material = geometry.firstMaterial?.copy() as? SCNMaterial ?? SCNMaterial()
    material.lightingModel = .physicallyBased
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
    part.material = material
    return material
  }

  // MARK: Every frame

  /// Draws at least one more picture.
  private func redraw() {
    frameIsStale = true
    displayLink?.isPaused = false
  }

  @objc private func frameWillStart(_ link: CADisplayLink) {
    // Nothing moves and nothing changed, so the last picture is still right. Whatever changes that
    // calls `redraw`.
    if !isModelReady || (motion.isResting && !frameIsStale) {
      lastFrame = nil
      link.isPaused = true
      return
    }
    let seconds = lastFrame.map { link.timestamp - $0 } ?? 0
    lastFrame = link.timestamp
    let finished = motion.advance(by: seconds)

    let isSeen = isOnScreen(at: link.timestamp)
    // Off screen, time goes on, so changes of mode still finish. And because the scene stays the
    // same, SceneKit doesn't draw.
    if isSeen { place() }
    frameIsStale = !isSeen
    pace(link, !isSeen ? .waiting : motion.isCalm ? .calm : .full)
    if finished {
      onTransitionEnd(["mode": motion.mode.rawValue])
    }
  }

  private enum Pace {
    /// As smooth as the screen can.
    case full
    /// Swaying is so slow that 30 frames per second look the same.
    case calm
    /// Only to see whether the view is back on screen.
    case waiting
  }

  private func pace(_ link: CADisplayLink, _ pace: Pace) {
    let range: CAFrameRateRange
    switch pace {
    case .full: range = CAFrameRateRange(minimum: 60, maximum: 120, preferred: 120)
    case .calm: range = CAFrameRateRange(minimum: 24, maximum: 60, preferred: 30)
    case .waiting: range = CAFrameRateRange(minimum: 8, maximum: 15, preferred: 10)
    }
    guard link.preferredFrameRateRange != range else { return }
    link.preferredFrameRateRange = range
    // SceneKit has its own clock, which would draw most pictures twice.
    sceneView.preferredFramesPerSecond =
      pace == .full ? (window?.screen.maximumFramesPerSecond ?? 60) : 30
  }

  /// False when the view is scrolled away or see-through. Only looks a few times per second.
  private func isOnScreen(at time: CFTimeInterval) -> Bool {
    guard time - lastLook >= 0.09 else { return isSeen }
    lastLook = time
    var visible = bounds
    var current: UIView = self
    while true {
      if current.isHidden || current.alpha == 0 || visible.isEmpty {
        isSeen = false
        return false
      }
      if current.clipsToBounds || current is UIWindow {
        visible = visible.intersection(current.bounds)
      }
      guard let parent = current.superview else { break }
      visible = current.convert(visible, to: parent)
      current = parent
    }
    isSeen = !visible.isEmpty
    return isSeen
  }

  private func place() {
    let pose = motion.pose
    let rig = CameraRig(
      width: Double(modelSize.x), height: Double(modelSize.y), depth: Double(modelSize.z),
      aspect: bounds.height > 0 ? bounds.width / bounds.height : 1,
      fill: fill, flatness: pose.flatness, scale: ownTransform.scale,
      shift: ownTransform.distance / max(bounds.height, 1))
    let turned =
      simd_quatf(angle: Float(remainder(pose.pitch, 2 * .pi)), axis: [1, 0, 0])
      * simd_quatf(angle: Float(remainder(pose.yaw, 2 * .pi)), axis: [0, 1, 0])
    let unitsPerPoint = rig.viewHeight / max(bounds.height, 1)
    pivot.simdTransform =
      simd_float4x4(columns: ownTransform.columns(unitsPerPoint: unitsPerPoint))
      * simd_float4x4(turned)
    cameraNode.simdPosition = [0, 0, Float(rig.distance)]
    camera.zNear = rig.near
    camera.zFar = rig.far
    camera.fieldOfView = rig.verticalFieldOfViewDegrees
  }

  // MARK: Gesture

  override func gestureRecognizerShouldBegin(_ recognizer: UIGestureRecognizer) -> Bool {
    guard recognizer === pan else { return super.gestureRecognizerShouldBegin(recognizer) }
    guard isModelReady, motion.canDrag else { return false }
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
    case .cancelled, .failed:
      motion.endDrag(yawVelocity: 0, pitchVelocity: 0)
    default:
      break
    }
    redraw()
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
