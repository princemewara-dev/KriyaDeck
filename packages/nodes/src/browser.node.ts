import { NodeExecutionContext, NodeExecutionResult } from './handlers.js';
import { resolveExpressionsInObject } from './expressions/parser.js';

export interface BrowserNodeParams {
  action?: 'navigate' | 'click' | 'type' | 'extract' | 'screenshot' | 'evaluate';
  url?: string;
  selector?: string;
  text?: string;
  extractType?: 'text' | 'attribute' | 'allText' | 'html';
  attributeName?: string;
  script?: string;
  headless?: boolean;
  timeoutMs?: number;
  waitForSelector?: string;
}

/**
 * Executes a browser automation node using Playwright.
 * Launches headless Chromium with strict lifecycle management to prevent zombie processes.
 */
export async function executeBrowserNode(context: NodeExecutionContext): Promise<NodeExecutionResult> {
  const resolvedParams: BrowserNodeParams = resolveExpressionsInObject(context.parameters, {
    json: context.inputData,
    variables: context.variables,
    nodeOutputs: context.nodeOutputs,
  });

  const action = resolvedParams.action || 'navigate';
  const url = resolvedParams.url;
  const timeoutMs = resolvedParams.timeoutMs || 25000;

  // Dynamically import playwright to avoid overhead when browser nodes are not invoked
  let chromium: any;
  try {
    const pw = await import('playwright');
    chromium = pw.chromium;
  } catch (err: any) {
    return {
      status: 'FAILED',
      error: `Playwright is not available or failed to load: ${err.message}`,
    };
  }

  let browser: any = null;
  let page: any = null;

  try {
    browser = await chromium.launch({
      headless: resolvedParams.headless !== false,
      args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage', '--disable-gpu'],
    });

    const browserContext = await browser.newContext({
      viewport: { width: 1280, height: 720 },
      userAgent:
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36 AutoPilotAI/1.0',
    });

    page = await browserContext.newPage();
    page.setDefaultTimeout(timeoutMs);

    // Initial navigation if URL provided
    if (url) {
      await page.goto(url, { waitUntil: 'domcontentloaded', timeout: timeoutMs });
    }

    let resultOutput: Record<string, any> = {
      action,
      url: page.url(),
      title: await page.title(),
      timestamp: new Date().toISOString(),
    };

    switch (action) {
      case 'navigate': {
        if (!url) {
          throw new Error('Target URL is required for browser navigate action');
        }
        if (resolvedParams.waitForSelector) {
          await page.waitForSelector(resolvedParams.waitForSelector, { timeout: timeoutMs });
        }
        const screenshotBuffer = await page.screenshot({ type: 'jpeg', quality: 70 });
        resultOutput.screenshotBase64 = `data:image/jpeg;base64,${screenshotBuffer.toString('base64')}`;
        resultOutput.status = 'navigated';
        break;
      }

      case 'click': {
        const selector = resolvedParams.selector;
        if (!selector) {
          throw new Error('CSS Selector is required for click action');
        }
        await page.waitForSelector(selector, { timeout: timeoutMs });
        await page.click(selector);
        resultOutput.clickedSelector = selector;
        break;
      }

      case 'type': {
        const selector = resolvedParams.selector;
        const text = resolvedParams.text || '';
        if (!selector) {
          throw new Error('CSS Selector is required for type action');
        }
        await page.waitForSelector(selector, { timeout: timeoutMs });
        await page.fill(selector, text);
        resultOutput.typedSelector = selector;
        resultOutput.textLength = text.length;
        break;
      }

      case 'extract': {
        const selector = resolvedParams.selector || 'body';
        const extractType = resolvedParams.extractType || 'text';
        await page.waitForSelector(selector, { timeout: timeoutMs });

        if (extractType === 'allText') {
          const texts = await page.$$eval(selector, (els: any[]) => els.map((el) => el.textContent?.trim() || ''));
          resultOutput.extracted = texts;
          resultOutput.count = texts.length;
        } else if (extractType === 'attribute' && resolvedParams.attributeName) {
          const attr = await page.getAttribute(selector, resolvedParams.attributeName);
          resultOutput.extracted = attr;
          resultOutput.attribute = resolvedParams.attributeName;
        } else if (extractType === 'html') {
          const html = await page.innerHTML(selector);
          resultOutput.extracted = html;
        } else {
          const text = await page.textContent(selector);
          resultOutput.extracted = text?.trim() || '';
        }
        break;
      }

      case 'screenshot': {
        const screenshotBuffer = await page.screenshot({ type: 'jpeg', quality: 80, fullPage: true });
        resultOutput.screenshotBase64 = `data:image/jpeg;base64,${screenshotBuffer.toString('base64')}`;
        resultOutput.format = 'jpeg';
        break;
      }

      case 'evaluate': {
        const script = resolvedParams.script || 'return document.title;';
        const evaluatedResult = await page.evaluate(new Function(script) as any);
        resultOutput.evaluated = evaluatedResult;
        break;
      }

      default:
        throw new Error(`Unsupported browser action: ${action}`);
    }

    return {
      status: 'SUCCESS',
      outputData: resultOutput,
    };
  } catch (err: any) {
    return {
      status: 'FAILED',
      error: `Browser automation error (${action}): ${err.message}`,
    };
  } finally {
    if (page) {
      await page.close().catch(() => {});
    }
    if (browser) {
      await browser.close().catch(() => {});
    }
  }
}
