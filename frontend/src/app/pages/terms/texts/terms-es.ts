import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TermsText } from './terms-text';

@Component({
  selector: 'app-terms-es',
  imports: [RouterLink],
  templateUrl: './terms-es.html',
  styleUrl: './terms-text.scss',
  host: { role: 'article' },
})
export class TermsEs extends TermsText {}
