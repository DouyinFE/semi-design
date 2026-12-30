import fs from 'fs-extra';
import path from 'path';
import os from 'os';
import { prepareScssMap, ScssMap } from './prepareScssMap';

const writeComponentScss = (scssMap: ScssMap['components'], tempDir: string) => {
    for (const componentName of Object.keys(scssMap)) {
        const componentDirPath = path.join(tempDir, 'components', componentName);
        fs.emptyDirSync(componentDirPath);
        for (const scssFileName of Object.keys(scssMap[componentName])) {
            fs.writeFileSync(path.join(componentDirPath, scssFileName), scssMap[componentName][scssFileName], { encoding: 'utf-8' });
        }
    }
    return;
};

const writeThemeScss = (scssMap: ScssMap['theme'], tempDir: string) => {
    const themeDirPath = path.join(tempDir, 'theme');
    fs.emptyDirSync(themeDirPath);

    for (const scssFileName of Object.keys(scssMap)) {
        fs.writeFileSync(path.join(themeDirPath, scssFileName), scssMap[scssFileName], { encoding: 'utf8' });
    }
    return;
};

const writeFile = (scssMap: ScssMap, tempDir: string = path.join(os.tmpdir(), `semi_scss_compile_${Date.now()}`)) => {
    fs.emptyDirSync(tempDir);

    const prepared = prepareScssMap(scssMap);
    writeComponentScss(prepared.components, tempDir);
    writeThemeScss(prepared.theme, tempDir);
    //write compile entry
    fs.writeFileSync(path.join(tempDir, 'index.scss'), prepared.index, { encoding: 'utf8' });
    return tempDir;
};

export default writeFile;
