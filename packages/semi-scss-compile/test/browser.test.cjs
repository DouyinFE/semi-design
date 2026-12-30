const assert = require('node:assert/strict');
const { test } = require('node:test');
const { mkdtempSync, rmSync } = require('node:fs');
const { tmpdir } = require('node:os');
const path = require('node:path');
const { writeFile, compilerFromScssMap, prepareScssMap } = require('@douyinfe/semi-scss-compile');
const { createCompiler } = require('@douyinfe/semi-scss-compile/browser');

const theme = {
    'index.scss': '@import "./palette";',
    '_palette.scss': '$background: #123456;',
    'global.scss': '.page { background: $background; }',
    'animation.scss': '.animation { opacity: 1; }',
    'local.scss': '$buttonColor: blue;',
    'custom.scss': '.custom { color: $buttonColor; }'
};
const components = {
    button: {
        'variables.scss': '$buttonColor: red;',
        'button.scss': '@import "./variables"; .button { color: $buttonColor; }',
        'iconButton.scss': '.iconButton { display: flex; }'
    },
    input: { 'input.scss': '', 'textarea.scss': '.textarea { display: block; }' },
    _portal: { 'portal.scss': '.portal { display: block; }' },
    keyframes: { 'rotate.scss': '.rotate { opacity: 0; }' }
};
const styles = {};
for (const [name, files] of Object.entries(components)) {
    for (const [file, text] of Object.entries(files)) {
        styles[name + '/' + file] = text;
    }
}

test('preparation preserves source files, import order and optional theme files', () => {
    const input = { components, theme };
    const snapshot = JSON.stringify(input);
    const result = prepareScssMap(input);
    assert.equal(JSON.stringify(input), snapshot);
    assert.deepEqual(prepareScssMap(input), result);
    assert.ok(!('local.scss' in result.theme) && !('custom.scss' in result.theme));
    assert.match(result.index, /button\/button\.scss[^]*input\/input\.scss[^]*_portal\/portal\.scss[^]*keyframes\/rotate\.scss/);
    assert.doesNotMatch(prepareScssMap({ components, theme: {} }).index, /animation/);
});

test('Node and browser compile the same SCSS in both output styles', () => {
    const dir = mkdtempSync(path.join(tmpdir(), 'semi-compile-test-'));
    try {
        writeFile({ components, theme }, dir);
        const compile = createCompiler(styles, theme);
        for (const style of ['expanded', 'compressed']) {
            const node = compilerFromScssMap(path.join(dir, 'index.scss'), style === 'compressed');
            assert.equal(compile(style), node.css.toString());
        }
        assert.match(compile(), /\.custom \{\s+color: blue;/);
        assert.match(compile(), /\.button \{\s+color: blue;/);
        assert.match(compile(), /#123456/);
    } finally {
        rmSync(dir, { recursive: true, force: true });
    }
});
