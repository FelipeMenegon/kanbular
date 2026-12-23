import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TermsText } from './terms-text';

@Component({
  selector: 'app-terms-pt',
  imports: [RouterLink],
  templateUrl: './terms-pt.html',
  styleUrl: './terms-text.scss',
  host: { role: 'article' },
})
export class TermsPt extends TermsText {}
