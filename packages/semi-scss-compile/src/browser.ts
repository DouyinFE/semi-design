import { compileString, Logger } from 'sass';
import { prepareScssMap, ScssFiles, ScssMap } from './utils/prepareScssMap';

export { prepareScssMap };
export type { ScssFiles, ScssMap };
export type Styles = Record<string, string>;

/** Compile in memory. Keys in styles are relative to the components directory. */
export function createCompiler(styles: Styles, theme: ScssFiles) {
    const components: ScssMap['components'] = Object.create(null);
    for (const [path, contents] of Object.entries(styles)) {
        const match = /^([\w-]+)\/([\w.-]+\.scss)$/.exec(path);
        if (!match) {
            throw new Error(`Invalid component SCSS path: ${path}`);
        }
        const [, name, file] = match;
        (components[name] ??= {})[file] = contents;
    }

    const prepared = prepareScssMap({ components, theme });
    const files = new Map<string, string>();
    for (const [name, sources] of Object.entries(prepared.components)) {
        for (const [file, contents] of Object.entries(sources)) {
            files.set(`/components/${name}/${file}`, contents);
        }
    }
    for (const [file, contents] of Object.entries(prepared.theme)) {
        files.set(`/theme/${file}`, contents);
    }

    const url = new URL('semi:///index.scss');
    return (style: 'expanded' | 'compressed' = 'expanded') => {
        const { css } = compileString(prepared.index, {
            url,
            style,
            charset: false,
            logger: Logger.silent,
            importer: {
                canonicalize(ref) {
                    const target = new URL(ref, url);
                    if (target.protocol !== url.protocol || target.host) return null;
                    const path = target.pathname.replace(/\.scss$/, '') + '.scss';
                    const partial = path.replace(/([^/]+)$/, '_$1');
                    for (const candidate of [path, partial]) {
                        if (files.has(candidate)) return new URL(candidate, url);
                    }
                    return null;
                },
                load(source) {
                    return { syntax: 'scss', contents: files.get(source.pathname)! };
                }
            }
        });
        if (!css.trim()) throw new Error('Empty theme CSS');
        return css;
    };
}
