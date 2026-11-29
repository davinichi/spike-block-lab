# SBLのサーバー配布

[別サーバー運用の手順](../docs/SELF-HOSTING.md) ／ [確認表](../docs/SELF-HOSTING-CHECKLIST.md)

すぐに配置する場合は [配布ZIP](releases/spike-block-lab-v1.1.0-self-host.zip) と [SHA-256](releases/spike-block-lab-v1.1.0-self-host.zip.sha256) をダウンロードします。ZIPの`www/`が公開フォルダーです。

`templates/`はサーバー設定例、`preview.mjs`はローカル確認用です。ソースからZIPを再作成する場合は、リポジトリ直下で`npm ci --ignore-scripts`、`npm run package:self-host`を実行してください。ライセンスを省略しないでください。
