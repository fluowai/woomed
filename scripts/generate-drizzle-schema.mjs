import fs from 'fs';

const dataServiceCode = fs.readFileSync('server/data-service.ts', 'utf8');

const regex = /cfg\("([^"]+)",\s*("[^"]+"|null),\s*\[([\s\S]*?)\]\)/g;
let match;
let schemaContent = `import { pgTable, text, timestamp, boolean, jsonb, uuid, integer, real } from 'drizzle-orm/pg-core';

export const tenants = pgTable('tenants', {
  id: uuid('id').defaultRandom().primaryKey(),
  slug: text('slug').unique().notNull(),
  legalName: text('legal_name').notNull(),
  tradeName: text('trade_name').notNull(),
  status: text('status').default('active'),
  createdAt: timestamp('created_at').defaultNow(),
  updatedAt: timestamp('updated_at').defaultNow(),
});

`;

const processedTables = new Set(['tenants']);

while ((match = regex.exec(dataServiceCode)) !== null) {
  const tableName = match[1];
  const tenantField = match[2].replace(/"/g, '');
  const fieldsStr = match[3];

  if (processedTables.has(tableName)) continue;
  processedTables.add(tableName);

  let fieldsCode = `  id: uuid('id').defaultRandom().primaryKey(),\n`;
  if (tenantField !== 'null') {
    fieldsCode += `  ${tenantField.replace(/_([a-z])/g, g => g[1].toUpperCase())}: uuid('${tenantField}').references(() => tenants.id),\n`;
  }

  const fieldRegex = /column:\s*"([^"]+)"/g;
  let fieldMatch;
  const processedFields = new Set(['id', 'created_at', 'updated_at', tenantField]);

  while ((fieldMatch = fieldRegex.exec(fieldsStr)) !== null) {
    const col = fieldMatch[1];
    if (processedFields.has(col)) continue;
    processedFields.add(col);
    const camel = col.replace(/_([a-z])/g, g => g[1].toUpperCase());
    fieldsCode += `  ${camel}: text('${col}'),\n`; // using text for all generic fields for safety
  }

  fieldsCode += `  createdAt: timestamp('created_at').defaultNow(),\n  updatedAt: timestamp('updated_at').defaultNow(),\n`;

  // snake to camel case for export name
  const exportName = tableName.replace(/_([a-z])/g, g => g[1].toUpperCase());
  
  schemaContent += `export const ${exportName} = pgTable('${tableName}', {\n${fieldsCode}});\n\n`;
}

fs.writeFileSync('server/schema.ts', schemaContent);
console.log('Schema generated!');
