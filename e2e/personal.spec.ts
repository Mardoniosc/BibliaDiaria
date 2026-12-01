import AxeBuilder from '@axe-core/playwright';
import { expect, type Page, test } from '@playwright/test';

import { waitForBibleReady } from './helpers';

async function expectNoSeriousA11y(page: Page, label: string): Promise<void> {
  const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze();
  const serious = results.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
  expect(serious.map((v) => `${label}: ${v.id} — ${v.help} (${v.nodes.length})`)).toEqual([]);
}

test.describe('Favoritos, anotações e busca (G6)', () => {
  test('favorita no leitor, marca o versículo e gerencia a lista (pesquisar, desfazer)', async ({ page }) => {
    await waitForBibleReady(page);
    await page.goto('/biblia/jo/3');
    await page.locator('#v16').click();
    await page.getByTestId('selection-favorite').click();
    await expect(page.getByTestId('selection-label')).toHaveText('Adicionado aos favoritos');
    await expect(page.getByTestId('selection-favorite')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('#v16').getByTestId('favorite-mark')).toBeVisible();
    await expect(page.locator('#v16')).toHaveAccessibleName(/\(favorito\)/);

    // Intervalo pela leitura do sorteio.
    await page.goto('/aleatorio?p=fl.4.13');
    await page.getByTestId('toggle-favorite').click();
    await expect(page.getByTestId('toggle-favorite')).toHaveText(/Favoritado/);

    await page.goto('/favoritos');
    await expect(page.getByTestId('favorite-item')).toHaveCount(2);
    await expect(page.getByTestId('favorite-item').first()).toContainText('Filipenses 4:13');
    await page.getByLabel('Pesquisar nos favoritos').fill('amou');
    await expect(page.getByTestId('favorite-item')).toHaveCount(1);
    await expect(page.getByTestId('favorite-item')).toContainText('João 3:16');
    await expect(page).toHaveURL(/\/favoritos\?q=amou$/);
    await page.getByLabel('Pesquisar nos favoritos').fill('xyzabc');
    await expect(page.getByText('Nenhum favorito encontrado para “xyzabc”.')).toBeVisible();
    await page.getByLabel('Pesquisar nos favoritos').fill('');

    await page.getByRole('button', { name: 'Remover João 3:16 dos favoritos' }).click();
    await expect(page.getByTestId('favorite-item')).toHaveCount(1);
    await page.getByTestId('undo-bar').getByRole('button', { name: 'Desfazer' }).click();
    await expect(page.getByTestId('favorite-item')).toHaveCount(2);

    // Criar imagem a partir do favorito.
    await page.getByTestId('favorite-item').filter({ hasText: 'João 3:16' }).getByRole('link', { name: 'Criar imagem' }).click();
    await expect(page.getByTestId('image-ref')).toHaveText('João 3:16');

    // Aparece no painel.
    await page.goto('/');
    await expect(page.getByTestId('dashboard-favorites').locator('li')).toHaveCount(2);
    await expectNoSeriousA11y(page, '/');
    await page.goto('/favoritos');
    await expectNoSeriousA11y(page, '/favoritos');
  });

  test('anota no leitor, edita pelo cartão, confirma a exclusão na lista', async ({ page }) => {
    await waitForBibleReady(page);
    await page.goto('/biblia/jo/3');
    await page.locator('#v16').click();
    await page.locator('#v17').click();
    await page.getByTestId('selection-annotate').click();
    const dialog = page.getByRole('dialog', { name: 'Nova anotação' });
    await expect(dialog).toBeVisible();
    await expect(dialog.getByTestId('annotation-ref')).toHaveText('João 3:16-17');
    await expect(dialog.getByLabel('Sua anotação')).toBeFocused();
    await expectNoSeriousA11y(page, 'diálogo de anotação');

    // Esc fecha sem salvar e devolve o foco.
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await expect(page.getByTestId('selection-annotate')).toBeFocused();

    await page.getByTestId('selection-annotate').click();
    await expect(dialog.getByTestId('save-annotation')).toBeDisabled();
    await dialog.getByLabel('Sua anotação').fill('Deus amou o mundo inteiro.\nInclusive a mim.');
    await dialog.getByTestId('save-annotation').click();
    await expect(dialog).toBeHidden();

    const note = page.getByTestId('annotation-note');
    await expect(note).toHaveCount(1);
    await expect(note).toContainText('Minha anotação · João 3:16-17');
    await expect(note).toContainText('Inclusive a mim.');
    // O cartão fica logo após o v. 17.
    await expect(page.locator('#v17 + aside')).toHaveAttribute('data-testid', 'annotation-note');

    await note.getByRole('button', { name: /Editar anotação/ }).click();
    const edit = page.getByRole('dialog', { name: 'Editar anotação' });
    await edit.getByLabel('Sua anotação').fill('Deus amou o mundo. Revisado.');
    await edit.getByTestId('save-annotation').click();
    await expect(note).toContainText('Revisado.');

    await page.goto('/anotacoes');
    await expect(page.getByTestId('annotation-item')).toHaveCount(1);
    await page.getByLabel('Pesquisar nas anotações').fill('revisado');
    await expect(page.getByTestId('annotation-item')).toHaveCount(1);
    await expectNoSeriousA11y(page, '/anotacoes');

    await page.getByRole('button', { name: 'Excluir anotação sobre João 3:16-17' }).click();
    const confirm = page.getByRole('alertdialog', { name: 'Excluir anotação?' });
    await expect(confirm).toBeVisible();
    await expect(confirm.getByRole('button', { name: 'Cancelar' })).toBeFocused();
    await confirm.getByRole('button', { name: 'Cancelar' }).click();
    await expect(page.getByTestId('annotation-item')).toHaveCount(1);
    await page.getByRole('button', { name: 'Excluir anotação sobre João 3:16-17' }).click();
    await confirm.getByTestId('confirm').click();
    await expect(page.getByText('Nenhuma anotação encontrada para “revisado”.')).toBeVisible();
  });

  test('busca palavras, expressões e referências com destaque (dados reais)', async ({ page }) => {
    await waitForBibleReady(page);
    await expect(page.getByTestId('check-search')).toHaveAttribute('data-state', 'ok');

    await page.goto('/busca?q="amor"');
    await expect(page.getByTestId('search-count')).toHaveText('163 versículos encontrados');
    await expect(page.getByTestId('text-results').locator('mark').first()).toHaveText(/^amor$/i);
    await page.getByTestId('load-more').click();
    await expect(page.getByTestId('text-results').locator('li')).toHaveCount(60);

    await page.goto('/busca?q=fé');
    await expect(page.getByTestId('search-count')).toHaveText('313 versículos encontrados');
    await page.getByText('Novo Testamento', { exact: true }).click();
    await expect(page).toHaveURL(/t=NT/);
    const nt = Number((await page.getByTestId('search-count').textContent())!.replace(/\D/g, ''));
    expect(nt).toBeGreaterThan(0);
    expect(nt).toBeLessThan(313);

    await page.goto('/busca?q=esperança');
    await expect(page.getByTestId('search-count')).toContainText('versículos encontrados');

    // Digitação com espera (debounce) e expressão exata.
    await page.goto('/busca');
    await page.getByRole('searchbox', { name: 'Buscar na Bíblia' }).fill('"luz do mundo"');
    await expect(page).toHaveURL(/q=%22luz/);
    await expect(page.getByTestId('search-count')).toHaveText('3 versículos encontrados');
    await expect(page.getByTestId('text-results')).toContainText('Mateus 5:14');
    await expect(page.getByTestId('text-results')).toContainText('João 8:12');

    await page.goto('/busca?q=João 3:16');
    const refs = page.getByTestId('reference-results');
    await expect(refs.getByRole('link')).toHaveCount(1);
    await expect(refs).toContainText('Porque Deus amou de tal modo o mundo');
    await refs.getByRole('link').click();
    await expect(page).toHaveURL(/\/biblia\/jo\/3\?v=16$/);

    await page.goto('/busca?q=Salmos 23');
    await expect(refs.getByRole('link')).toHaveCount(2);
    await expect(refs.getByRole('link').nth(1)).toContainText('Salmos 22');
    await expect(refs.getByRole('link').nth(1)).toContainText('Corresponde ao Salmo 23 na numeração hebraica');
    await expect(refs.getByRole('link').nth(1)).toContainText('O Senhor me apascenta');
    await expectNoSeriousA11y(page, '/busca');
  });
});
