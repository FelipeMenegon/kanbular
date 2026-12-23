import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TermsText } from './terms-text';

@Component({
  selector: 'app-terms-en',
  imports: [RouterLink],
  templateUrl: './terms-en.html',
  styleUrl: './terms-text.scss',
  host: { role: 'article' },
})
export class TermsEn extends TermsText {}
