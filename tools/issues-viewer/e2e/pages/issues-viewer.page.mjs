import { IssueRailComponent } from '../components/issue-rail.component.mjs';
import { IssueDetailComponent } from '../components/issue-detail.component.mjs';

export class IssuesViewerPage {
  /** @param {import('@playwright/test').Page} page */
  constructor(page) {
    this.page = page;
    this.header = page.locator('header.app-header');
    this.brand = page.locator('.app-header__brand');
    this.headerTitle = page.locator('.app-header__title');
    this.themeToggleButton = page.locator('#theme-toggle');
    this.rail = new IssueRailComponent(page);
    this.detail = new IssueDetailComponent(page);
  }

  async goto(url) {
    await this.page.goto(url);
  }

  async toggleTheme() {
    await this.themeToggleButton.click();
  }

  async pressKey(key) {
    await this.page.keyboard.press(key);
  }
}
