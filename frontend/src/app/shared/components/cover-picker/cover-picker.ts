import { Component, model } from '@angular/core';
import { PROJECT_COLORS, PROJECT_STYLES, ProjectColor, ProjectStyle } from '../../models/project';

// Cor e estilo da capa: usado no "Novo projeto" e no editor de template
@Component({
  selector: 'app-cover-picker',
  templateUrl: './cover-picker.html',
  styleUrl: './cover-picker.scss',
})
export class CoverPicker {
  readonly color = model.required<ProjectColor>();
  readonly coverStyle = model.required<ProjectStyle>();

  protected readonly colors = PROJECT_COLORS;
  protected readonly styles = PROJECT_STYLES;
}
