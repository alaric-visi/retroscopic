/** The live shader editor (Ctrl/Cmd+L), with its error panel and line marker. */
export class Editor {
  #textarea: HTMLTextAreaElement;
  #errorField: HTMLElement;
  #errorIndicator: HTMLElement;

  constructor(textarea: HTMLTextAreaElement, errorField: HTMLElement, errorIndicator: HTMLElement) {
    this.#textarea = textarea;
    this.#errorField = errorField;
    this.#errorIndicator = errorIndicator;
    textarea.addEventListener('keydown', (e) => this.#handleKeydown(e));
    textarea.addEventListener('scroll', () => this.#handleScroll());
  }

  get hidden() { return this.#textarea.classList.contains('hidden'); }
  set hidden(v: boolean) { v ? this.#hide() : this.#show(); }
  get text() { return this.#textarea.value; }
  set text(v: string) { this.#textarea.value = v; }
  get scrollTop() { return this.#textarea.scrollTop; }
  set scrollTop(v: number) { this.#textarea.scrollTop = v; }

  setError(msg: string) {
    this.#errorField.innerHTML = msg;
    this.#errorField.classList.add('opaque');
    this.#errorField.classList.remove('hidden');
    const match = msg.match(/ERROR: \d+:(\d+):/);
    const line = match ? parseInt(match[1]) : 0;
    // Measure how far down the failing line sits using an off-flow copy of the text box.
    const overlay = document.createElement('pre');
    overlay.classList.add('overlay');
    overlay.textContent = '\n'.repeat(line);
    document.body.appendChild(overlay);
    const offset = parseInt(getComputedStyle(overlay).height);
    this.#errorIndicator.style.setProperty('--top', offset + 'px');
    this.#errorIndicator.style.visibility = 'visible';
    this.#errorIndicator.classList.remove('hidden');
    document.body.removeChild(overlay);
  }

  clearError() {
    this.#errorField.textContent = '';
    this.#errorField.classList.remove('opaque');
    this.#errorField.classList.add('hidden');
    this.#errorField.blur();
    this.#errorIndicator.style.visibility = 'hidden';
    this.#errorIndicator.classList.add('hidden');
  }

  focus() { this.#textarea.focus(); }

  #hide() {
    for (const el of [this.#errorIndicator, this.#errorField, this.#textarea]) el.classList.add('hidden');
  }

  #show() {
    for (const el of [this.#errorIndicator, this.#errorField, this.#textarea]) el.classList.remove('hidden');
    this.focus();
  }

  #handleScroll() {
    this.#errorIndicator.style.setProperty('--scroll-top', `${this.#textarea.scrollTop}px`);
  }

  #handleKeydown(e: KeyboardEvent) {
    if (e.key === 'Tab') {
      e.preventDefault();
      this.#handleTabKey(e.shiftKey);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      this.#handleEnterKey();
    }
  }

  #handleTabKey(shift: boolean) {
    if (this.#getSelectedText() === '') this.#indentAtCursor();
    else if (shift) this.#unindentSelectedText();
    else this.#indentSelectedText();
  }

  #getSelectedText() {
    const ed = this.#textarea;
    return ed.value.substring(ed.selectionStart, ed.selectionEnd);
  }

  // execCommand is deprecated, but it is still the only way to edit a textarea
  // from code while keeping the browser's undo history.
  #insertText(text: string) {
    document.execCommand('insertText', false, text);
  }

  #indentAtCursor() {
    const ed = this.#textarea;
    const pos = ed.selectionStart;
    this.#insertText('\t');
    ed.selectionStart = ed.selectionEnd = pos + 1;
  }

  #indentSelectedText() {
    const ed = this.#textarea;
    const pos = ed.selectionStart;
    this.#insertText(this.#getSelectedText().split('\n').map(l => '\t' + l).join('\n'));
    ed.selectionStart = pos;
  }

  #unindentSelectedText() {
    const ed = this.#textarea;
    const pos = ed.selectionStart;
    this.#insertText(this.#getSelectedText().split('\n').map(l => l.replace(/^\t/, '').replace(/^ /, '')).join('\n'));
    ed.selectionStart = pos;
  }

  /** Insert a newline that keeps the current line's indentation, and keep the caret in view. */
  #handleEnterKey() {
    const ed = this.#textarea;
    const visTop = ed.scrollTop;
    const pos = ed.selectionStart;
    let start = pos - 1;
    while (start >= 0 && ed.value[start] !== '\n') start--;
    let newLine = '';
    while (start < pos - 1 && (ed.value[start + 1] === ' ' || ed.value[start + 1] === '\t')) {
      newLine += ed.value[start + 1];
      start++;
    }
    this.#insertText('\n' + newLine);
    ed.selectionStart = ed.selectionEnd = pos + 1 + newLine.length;
    ed.scrollTop = visTop;
    const lineH = ed.scrollHeight / ed.value.split('\n').length;
    const line = ed.value.substring(0, pos).split('\n').length;
    const visBot = ed.scrollTop + ed.clientHeight;
    const lineTop = lineH * (line - 1);
    const lineBot = lineH * (line + 2);
    if (lineTop < visTop) ed.scrollTop = lineTop;
    if (lineBot > visBot) ed.scrollTop = lineBot - ed.clientHeight;
  }
}
