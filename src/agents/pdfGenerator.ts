import { AgentDefinition, AgentContext, AgentResult } from '../core/types';
import { z } from 'zod';
import path from 'path';
import fs from 'fs';

/**
 * Agent to generate PDFs from web pages
 */
export const pdfGeneratorAgent: AgentDefinition = {
  id: 'pdf-generator',
  name: 'PDF Generator',
  description: 'Converts web pages to PDF documents with custom styling and options',

  argsSchema: z.object({
    url: z.string().url('Must be a valid URL'),
    outputName: z.string().optional().describe('Output filename without extension'),
    format: z.enum(['A4', 'Letter', 'Legal']).optional().default('A4'),
    landscape: z.boolean().optional().default(false),
    margin: z.object({
      top: z.string().optional(),
      right: z.string().optional(),
      bottom: z.string().optional(),
      left: z.string().optional()
    }).optional(),
    printBackground: z.boolean().optional().default(true),
    displayHeaderFooter: z.boolean().optional().default(false),
    headerTemplate: z.string().optional(),
    footerTemplate: z.string().optional(),
    timeout: z.number().positive().optional().default(30000)
  }),

  async run(context: AgentContext): Promise<AgentResult> {
    const { page, log, args } = context;

    try {
      log(`Navigating to: ${args.url}`);
      await page.goto(args.url as string, {
        waitUntil: 'networkidle',
        timeout: args.timeout as number
      });

      log('Page loaded, waiting for content to render...');
      await page.waitForTimeout(2000); // Let dynamic content render

      // Create PDFs directory if it doesn't exist
      const pdfDir = path.join(process.cwd(), 'pdfs');
      if (!fs.existsSync(pdfDir)) {
        fs.mkdirSync(pdfDir, { recursive: true });
      }

      // Generate filename
      const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
      const outputName = args.outputName || `pdf-${timestamp}`;
      const pdfPath = path.join(pdfDir, `${outputName}.pdf`);

      log(`Generating PDF with format: ${args.format}`);

      // Generate PDF
      await page.pdf({
        path: pdfPath,
        format: args.format as any,
        landscape: args.landscape as boolean,
        margin: args.margin as any,
        printBackground: args.printBackground as boolean,
        displayHeaderFooter: args.displayHeaderFooter as boolean,
        headerTemplate: args.headerTemplate as string,
        footerTemplate: args.footerTemplate as string
      });

      // Get file size
      const stats = fs.statSync(pdfPath);
      const fileSizeKB = (stats.size / 1024).toFixed(2);

      log(`PDF generated successfully: ${pdfPath}`);
      log(`File size: ${fileSizeKB} KB`);

      return {
        success: true,
        data: {
          url: args.url,
          pdfPath,
          fileName: `${outputName}.pdf`,
          fileSizeKB: parseFloat(fileSizeKB),
          format: args.format,
          landscape: args.landscape,
          generatedAt: new Date().toISOString()
        },
        metadata: {
          outputDirectory: pdfDir
        }
      };

    } catch (error: any) {
      log(`Error generating PDF: ${error.message}`, 'error');
      return {
        success: false,
        error: error.message
      };
    }
  }
};
