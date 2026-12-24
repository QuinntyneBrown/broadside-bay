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
    this.depsRegion = page.locator('#viewer .deps');
    this.dependsOnGroup = page.locator('#viewer .deps__group[data-deps-kind="depends-on"]');
    this.blocksGroup = page.locator('#viewer .deps__group[data-deps-kind="blocks"]');
  }

  docLinkByText(label) {
    return this.markdownArticle.locator('a[data-doc-link]', { hasText: label });
  }

  depChip(number) {
    return this.dependsOnGroup.locator(`[data-dep-number="${number}"]`);
  }

  blocksChip(number) {
    return this.blocksGroup.locator(`[data-dep-number="${number}"]`);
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

  async clickDependency(number) {
    await this.depChip(number).click();
  }

  async clickBlockedIssue(number) {
    await this.blocksChip(number).click();
  }
}
