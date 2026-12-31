package expo.modules.specular

import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import expo.modules.specular.core.MotionMode

class SpecularModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("Specular")

    View(SpecularView::class) {
      Events("onLoad", "onError", "onTransitionEnd")

      Prop("modelUri") { view: SpecularView, uri: String? -> view.modelUri = uri }
      Prop("labels") { view: SpecularView, labels: Map<String, Label>? ->
        view.labels = labels.orEmpty()
      }
      Prop("mode") { view: SpecularView, mode: String ->
        view.mode = MotionMode.entries.find { it.name.lowercase() == mode } ?: MotionMode.IDLE
      }
      Prop("modelTransform") { view: SpecularView, steps: List<Map<String, Any?>>? ->
        view.modelTransform = steps.orEmpty()
      }
      Prop("spinSpeed") { view: SpecularView, degrees: Double ->
        view.spinSpeed = Math.toRadians(degrees)
      }
      Prop("fill") { view: SpecularView, fill: Double -> view.fill = fill }
      Prop("gestureEnabled") { view: SpecularView, enabled: Boolean ->
        view.gestureEnabled = enabled
      }
      Prop("afterDrag") { view: SpecularView, action: String -> view.staysPut = action == "stay" }

      OnViewDidUpdateProps { view: SpecularView -> view.propsDidUpdate() }
      OnViewDestroys { view: SpecularView -> view.destroy() }
    }
  }
}
