import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const controllersDir = path.join(__dirname, 'src', 'controllers');
const routesDir = path.join(__dirname, 'src', 'routes');

function convertFile(filePath) {
  let content = fs.readFileSync(filePath, 'utf8');

  // Convert require statements
  content = content.replace(
    /const\s+(\w+)\s+=\s+require\(['"](.+?)['"]\);/g,
    (match, varName, modulePath) => {
      // Add .js extension if it's a relative path and doesn't have an extension
      if (modulePath.startsWith('.') && !modulePath.endsWith('.js')) {
        modulePath += '.js';
      }
      return `import ${varName} from '${modulePath}';`;
    },
  );

  // Convert destructured require
  content = content.replace(
    /const\s+\{([^}]+)\}\s+=\s+require\(['"](.+?)['"]\);/g,
    (match, vars, modulePath) => {
      if (modulePath.startsWith('.') && !modulePath.endsWith('.js')) {
        modulePath += '.js';
      }
      return `import {${vars}} from '${modulePath}';`;
    },
  );

  // Convert module.exports = { ... }
  content = content.replace(/module\.exports\s+=\s+\{([^}]+)\};/gs, (match, exports) => {
    const exportNames = exports
      .split(',')
      .map(name => name.trim())
      .filter(name => name);
    // Just remove module.exports block, we'll add individual exports
    return '';
  });

  // Convert const functionName = to export const functionName =
  content = content.replace(
    /^const\s+(\w+)\s+=\s+asyncHandler/gm,
    'export const $1 = asyncHandler',
  );

  // Write back
  fs.writeFileSync(filePath, content, 'utf8');
  console.log(`✅ Converted: ${path.basename(filePath)}`);
}

// Convert all controller files
const controllers = fs.readdirSync(controllersDir).filter(file => file.endsWith('.js'));
controllers.forEach(file => {
  convertFile(path.join(controllersDir, file));
});

// Convert all route files
const routes = fs.readdirSync(routesDir).filter(file => file.endsWith('.js'));
routes.forEach(file => {
  convertFile(path.join(routesDir, file));
});

console.log('\n🎉 Conversion complete!');
