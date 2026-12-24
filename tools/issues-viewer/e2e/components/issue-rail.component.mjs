export class IssueRailComponent {
  /** @param {import('@playwright/test').Page} page */
  constructor(page) {
    this.page = page;
    this.root = page.locator('aside.rail');
    this.searchInput = page.locator('#search');
    this.hideEpicsCheckbox = page.locator('#hide-epics');
    this.statsRegion = page.locator('#stats');
    this.progressBar = page.locator('#stats [role="progressbar"]');
    this.issueRows = page.locator('#issue-list .issue-row');
    this.emptyMessage = page.locator('#issue-list .issue-list__empty');
    this.deployedAt = page.locator('#deployed-at');
  }

  statusFilterButton(filter) {
    return this.page.locator(`#status-filter [data-filter="${filter}"]`);
  }

  issueRow(filename) {
    return this.page.locator(`#issue-list .issue-row[data-file="${filename}"]`);
  }

  rowStatus(filename) {
    return this.issueRow(filename).locator('.status');
  }

  rowTags(filename) {
    return this.issueRow(filename).locator('.tag');
  }

  rowChecklistFact(filename) {
    return this.issueRow(filename).locator('.issue-row__fact');
  }

  rowBlockedTag(filename) {
    return this.issueRow(filename).locator('.tag--blocked');
  }

  rowReadyTag(filename) {
    return this.issueRow(filename).locator('.tag--ready');
  }

  async search(query) {
    await this.searchInput.fill(query);
  }

  async clearSearch() {
    await this.searchInput.fill('');
  }

  async filterByStatus(filter) {
    await this.statusFilterButton(filter).click();
  }

  async setHideEpics(checked) {
    if (checked) {
      await this.hideEpicsCheckbox.check();
    } else {
      await this.hideEpicsCheckbox.uncheck();
    }
  }

  async selectIssue(filename) {
    await this.issueRow(filename).click();
  }
}
