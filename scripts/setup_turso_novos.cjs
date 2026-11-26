const https = require('https');

const TURSO_URL = 'https://inventario-contagem-mayconmiguel.aws-sa-east-1.turso.io/v2/pipeline';
const TURSO_TOKEN = 'eyJhbGciOiJFZERTQSIsInR5cCI6IkpXVCJ9.eyJhIjoicnciLCJpYXQiOjE3OTI1ODc0NDIsImlkIjoiMDFhMTVlODYtMmIwMS03ZTQwLTk5ODctZmY1NjY0NjUwOTc1Iiwia2lkIjoid0tuUjN5OGxoLW5SVDhBcXNGVkI4UlhYWG42dFBqX2h2VDVnRE9ybzY3QSIsInJpZCI6IjBkZjNlOWJmLWI0MGEtNDE0Ni1hMDI5LWE3M2M3NTIxOTg4OSJ9.4XZyt_vTPcQZIkmk8qEgAPtCCpRhRTCKDGECCJHOBAV9rjO0kMczi95NCEGEmLem9NBR9VGxiNxLq5Dx5y6qAg';

async function executeTurso(sql, args = []) {
  return new Promise((resolve, reject) => {
    const url = new URL(TURSO_URL);
    const body = JSON.stringify({
      requests: [
        {
          type: 'execute',
          stmt: {
            sql,
            args: args.map(a => {
              if (a === null || a === undefined) return { type: 'null' };
              if (typeof a === 'number') {
                return Number.isInteger(a) ? { type: 'integer', value: String(a) } : { type: 'float', value: a };
              }
              return { type: 'text', value: String(a) };
            })
          }
        }
      ]
    });

    const req = https.request(url, {
      method: 'POST',
      headers: {
        'Authorization': 'Bearer ' + TURSO_TOKEN,
        'Content-Type': 'application/json'
      }
    }, (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        try {
          resolve(JSON.parse(data));
        } catch (e) {
          resolve(data);
        }
      });
    });
    req.on('error', reject);
    req.write(body);
    req.end();
  });
}

async function main() {
  console.log('1. Criando tabela expedicao_novos no Turso Cloud...');
  const createSql = `
    CREATE TABLE IF NOT EXISTS expedicao_novos (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      lote_id TEXT NOT NULL,
      localidade TEXT NOT NULL,
      secretaria TEXT,
      tipo TEXT NOT NULL,
      patrimonio TEXT NOT NULL,
      numero_serie TEXT,
      marca_modelo TEXT,
      origem_recurso TEXT DEFAULT 'Municipal',
      data_expedicao TEXT NOT NULL,
      usuario TEXT,
      origem_registro TEXT DEFAULT 'bipagem_galpao',
      observacoes TEXT,
      created_at TEXT DEFAULT (datetime('now', 'localtime'))
    );
  `;
  const resCreate = await executeTurso(createSql);
  console.log('Resultado Create Table:', JSON.stringify(resCreate));

  console.log('2. Criando índices no Turso...');
  await executeTurso('CREATE INDEX IF NOT EXISTS idx_exp_novos_patrimonio ON expedicao_novos(patrimonio);');
  await executeTurso('CREATE INDEX IF NOT EXISTS idx_exp_novos_localidade ON expedicao_novos(localidade);');
  await executeTurso('CREATE INDEX IF NOT EXISTS idx_exp_novos_tipo ON expedicao_novos(tipo);');
  await executeTurso('CREATE INDEX IF NOT EXISTS idx_exp_novos_lote ON expedicao_novos(lote_id);');

  console.log('3. Verificando tabela expedicao_novos no Turso...');
  const resCount = await executeTurso('SELECT count(*) as total FROM expedicao_novos');
  console.log('Resultado Select Count:', JSON.stringify(resCount));
}

main().catch(console.error);
