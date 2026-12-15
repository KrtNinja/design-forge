if (!customElements.get('strict-toggle')) {
  customElements.define('strict-toggle', class extends HTMLElement {
    connectedCallback() {
      const button = this.querySelector('button');
      button.onclick = () => {
        button.ariaPressed = button.ariaPressed === 'true' ? 'false' : 'true';
      };
    }
  });
}
