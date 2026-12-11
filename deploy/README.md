# SBLのサーバー配布

[別サーバー運用の手順](../docs/SELF-HOSTING.md) ／ [確認表](../docs/SELF-HOSTING-CHECKLIST.md)

すぐに配置する場合は [配布ZIP](releases/spike-block-lab-v1.6.4-self-host.zip) と [SHA-256](releases/spike-block-lab-v1.6.4-self-host.zip.sha256) をダウンロードします。ZIPの`www/`が公開フォルダーです。

`templates/`はサーバー設定例、`preview.mjs`はローカル確認用です。ソースからZIPを再作成する場合は、リポジトリ直下で`npm ci --ignore-scripts`、`npm run package:self-host`を実行してください。ライセンスを省略しないでください。

### v1.4.3以降の起動ファイル

`www/`の全ファイルを一式で配置してください。`release.json`と`assets/`内の内容ハッシュ付きフォルダーも必要です。`index.html`だけを差し替えると必要なファイルが不足する場合があります。最新版の確認は起動後に行い、確認通信が失敗しても起動を止めません。更新時は新しい一式を準備して切り替え、HTMLとrelease.jsonには長期キャッシュを設定しないでください。作品データは端末のブラウザーにあり、再読み込みでは削除しません。

## 学校ごとのサンプル一覧

[サンプル管理とZIP配置の手順](../docs/SAMPLE-MANAGEMENT.md)を参照してください。登録は .spikelab、担当者へ渡す一式はZIPです。展開後、SBLの公開フォルダーのsamplesへ作品ファイルを先に、catalog.jsonを最後に配置します。SBL本体の再ビルドは不要です。アプリ更新時は学校独自のsamplesフォルダーを先にバックアップし、更新後に戻してください。

端末で適用したサンプル一覧は、サーバーを更新しても優先されます。新しい配布一覧を使う場合は「この端末の適用を解除」を押します。学校全体への反映はZIP方式のままです。
