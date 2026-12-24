export class IssueDetailComponent {
  /** @param {import('@playwright/test').Page} page */
  constructor(page) {
    this.page = page;
    this.root = page.locator('#main');
    this.toolbarPath = page.locator('#doc-path');
    this.backButton = page.locator('#back-btn');
    this.renderedButton = page.locator('#view-rendered');
    this.rawButton = page.locator('#view-raw');
    this.viewerCard = page.locator('#viewer');
    this.markdownArticle = page.locator('#viewer .markdown');
    this.rawContent = page.locator('#viewer .raw');
    this.emptyMessage = page.locator('#viewer .document__empty');
    this.dangerNotice = page.locator('#viewer .notice--danger');
    this.taskCheckboxes = page.locator('#viewer .markdown__task input[type="checkbox"]');
  }

  docLinkByText(label) {
    return this.markdownArticle.locator('a[data-doc-link]', { hasText: label });
  }

  async switchToRaw() {
    await this.rawButton.click();
  }

  async switchToRendered() {
    await this.renderedButton.click();
  }

  async goBack() {
    await this.backButton.click();
  }

  async clickDocLink(label) {
    await this.docLinkByText(label).click();
  }
}
