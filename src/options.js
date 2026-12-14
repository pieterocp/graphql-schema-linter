import path from 'path';

import cosmiconfig from 'cosmiconfig';

export function loadOptionsFromConfigDir(configDirectory) {
  const searchPath = configDirectory || './';

  const cosmic = cosmiconfig('graphql-schema-linter', {
    cache: false,
  }).searchSync(searchPath);

  if (cosmic) {
    let schemaPaths = [];
    let customRulePaths = [];

    // If schemaPaths come from cosmic, we resolve the given paths relative to the searchPath.
    if (cosmic.config.schemaPaths) {
      schemaPaths = cosmic.config.schemaPaths.map((schemaPath) =>
        path.resolve(searchPath, schemaPath)
      );
    }

    // If customRulePaths come from cosmic, we resolve the given paths relative to the searchPath.
    if (cosmic.config.customRulePaths) {
      customRulePaths = cosmic.config.customRulePaths.map((schemaPath) =>
        path.resolve(searchPath, schemaPath)
      );
    }

    const options = {
      rules: cosmic.config.rules,
      rulesOptions: cosmic.config.rulesOptions || {},
      ignore: cosmic.config.ignore || {},
      customRulePaths: customRulePaths || [],
      schemaPaths: schemaPaths,
    };

    // Only set when configured, so that it does not override the default.
    if (cosmic.config.commentDescriptions !== undefined) {
      options.commentDescriptions = Boolean(cosmic.config.commentDescriptions);
    }

    return options;
  } else {
    return {};
  }
}
