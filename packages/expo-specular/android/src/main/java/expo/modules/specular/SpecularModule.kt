package expo.modules.specular

import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import expo.modules.specular.core.MotionPhase

class SpecularModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("Specular")

    View(SpecularView::class) {
      Events("onLoad", "onError", "onPhaseEnd")

      Prop("modelUri") { view: SpecularView, uri: String? -> view.modelUri = uri }
      Prop("name") { view: SpecularView, name: String? -> view.name = name.orEmpty() }
      Prop("nameStyle") { view: SpecularView, style: NameStyle? ->
        view.nameStyle = style ?: NameStyle()
      }
      Prop("nameSurface") { view: SpecularView, surface: String -> view.nameSurface = surface }
      Prop("phase") { view: SpecularView, phase: String ->
        view.phase = MotionPhase.entries.find { it.name.lowercase() == phase } ?: MotionPhase.IDLE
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
