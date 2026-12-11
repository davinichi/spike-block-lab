# SBLを別のサーバーで運用する

2026年12月11日更新。対象：**SPIKE Block Lab v1.6.3／標準Hub OS**。

SBLはHTML・JavaScript・画像・マニュアルを配信する静的Webアプリです。サーバー側のPython実行環境・データベース・ChatGPT／Sitesのアカウントや認証キーは不要です。SPIKEとの通信は、利用者のパソコンのブラウザーが直接行います。サーバーへSPIKEを接続する構成ではありません。

## 1. ダウンロードするもの

- [サーバー配置用ZIP](https://github.com/davinichi/spike-block-lab/raw/main/deploy/releases/spike-block-lab-v1.6.3-self-host.zip)
- [ZIPのSHA-256](https://github.com/davinichi/spike-block-lab/raw/main/deploy/releases/spike-block-lab-v1.6.3-self-host.zip.sha256)
- [導入・授業前の確認表](https://github.com/davinichi/spike-block-lab/blob/main/docs/SELF-HOSTING-CHECKLIST.md)

GitHubの通常の「Code → Download ZIP」は開発用ソースです。すぐに配置する場合は、上の**サーバー配置用ZIP**を使ってください。

ZIPの照合例（Windows PowerShell）：

```powershell
Get-FileHash .\spike-block-lab-v1.6.3-self-host.zip -Algorithm SHA256
```

Linuxでは、ZIPと`.sha256`を同じフォルダーへ保存して`sha256sum -c spike-block-lab-v1.6.3-self-host.zip.sha256`を実行できます。

展開すると、次のものが入っています。

| ファイル・フォルダー | 用途 |
| --- | --- |
| `www/` | サーバーへ配置する公開用ファイル一式。日本語・英語、Blockly、サンプル、HTML／PDFマニュアル、ライセンスを含む |
| `README.md`・`CHECKLIST.md` | この運用手順と確認表 |
| `Caddyfile`・`compose.yaml`・`.env.example` | HTTPSで配信する設定例 |
| `nginx.conf.example` | 既存nginxサーバーを使う場合の設定例 |
| `preview.mjs` | 展開した一式を自分のパソコンで確認する補助サーバー |
| `BUILD-INFO.json` | アプリの版番号とビルド時のソース参照コミット |
| `SHA256SUMS` | ZIP内の各ファイルのハッシュ。自身を除く全ファイルを収録 |
| `LICENSE.txt`・`THIRD_PARTY.md` | 利用条件と第三者コードの出典 |

このZIPにリポジトリの開発環境一式、試験ファイル、利用者の作品、接続情報、認証キーは含めません。Blocklyなどのブラウザー用ライブラリーは同梱しています。通常の編集でCDNから追加取得する構成ではありませんが、オフライン専用アプリやPWAとしての動作を保証するものではありません。

## 2. 既存のHTTPSサーバーへ配置する方法

1. ZIPを展開し、`www/`の**中身をすべて**、専用サイトの公開フォルダーへ配置します。`en/`、`vendor/`、各マニュアルの位置関係を変えないでください。
2. `https://sbl.example.org/`のようなHTTPSのURLから、通常のブラウザーのタブで開きます。例のホスト名は実際のものへ変更してください。
3. `.js`はJavaScript、`.css`はCSS、`.pdf`はPDFとして配信します。存在しないJavaScriptのURLに`index.html`を返す「SPAフォールバック」は設定しません。
4. 更新を反映しやすくするため、`Cache-Control: no-cache`を設定します。設定例には`X-Content-Type-Options: nosniff`も含めています。
5. Bluetooth／USBを禁止する上位サーバーの設定がないか確認します。対応ブラウザー向けの例は`Permissions-Policy: bluetooth=(self), serial=(self)`です。USB接続はSBLではWeb Serialを使用します。

まずは専用ホスト名のルート`/`へ配置する方法を推奨します。学校の認証システム、サブフォルダー運用、独自のCSPや埋込み画面を組み合わせる場合は、その環境で別途検証してください。SBL自体にはログイン・利用者管理機能がありません。

nginxを使用する管理者向けに`nginx.conf.example`を添付しています。証明書の取得・配置は既存環境の手順に従い、ホスト名、公開フォルダー、証明書パスを修正してから適用してください。

## 3. DockerとCaddyで新しいHTTPSサーバーを用意する例

Linuxサーバー、Docker EngineとCompose、実際のホスト名が用意されている場合の例です。DNSをサーバーへ向け、TCP 80／443への到達を管理者が設定します。既存のWebサーバーが同じポートを使っている場合、そのまま実行せず既存環境へ組み込んでください。

展開先で`.env.example`を`.env`にコピーし、次の値を編集します。

```dotenv
SBL_DOMAIN=sbl.your-school.example
```

`example`を含む例示ドメインのままでは運用できません。実際に管理しているホスト名へ置き換えてください。次を展開先で実行します。

```sh
docker compose config
docker compose up -d
docker compose logs --tail=100 sbl
```

`https://設定したホスト名/`を開きます。Caddyが公開用証明書を取得できるネットワーク条件が必要です。証明書関連のデータはComposeの`caddy_data`に保存されます。更新時に削除しないでください。内部限定の学校ネットワークでは、組織が管理する信頼済み証明書を使う既存HTTPSサーバーへの配置も選べます。ブラウザーの証明書警告を無視する運用はしません。

停止は`docker compose stop`、再開は`docker compose start`です。設定変更後は`docker compose config`で確認してから`docker compose up -d`で適用します。Caddyのイメージ更新はアプリの更新とは別作業です。学校で検証したイメージのタグ／ダイジェストを固定する運用も検討してください。

## 4. 自分のパソコンで展開内容だけを確認する

Node.js 24以上が入ったパソコンで、ZIPの展開先から実行します。追加の`npm install`は不要です。

```sh
node preview.mjs
```

`http://127.0.0.1:8766/`を開きます。これは**同じパソコンでの確認用**です。補助サーバーはループバックだけで待ち受けます。別のパソコンやChromebookへHTTPのIPアドレスを配るための機能ではありません。共有運用は前節のHTTPSサーバーを使ってください。停止は`Ctrl+C`です。

## 5. ブラウザーとSPIKE接続の条件

BluetoothはWeb Bluetooth、USBケーブルはWeb Serialを使います。これらのAPIに対応し、学校の管理設定で機器接続が許可されたChrome／Edge等の通常のタブで開いてください。OS・ブラウザー・端末管理によって利用できる接続方式は変わります。画面が表示できることと、SPIKEに接続できることは別に確認します。

共有サーバーではHTTPSが必要です。`http://192.168...`などのLAN内HTTP、`file://`、学習サイトの埋込み画面は基本の運用手順に含めません。Bluetoothやシリアルを制限する管理ポリシー、既存サイトでのSPIKE接続との競合も確認してください。端末の接続許可は利用者の操作で与えます。

参照：[Chrome Web Bluetoothのセキュリティ条件](https://developer.chrome.com/docs/capabilities/bluetooth)、[Chrome Web Serial](https://developer.chrome.com/docs/capabilities/serial)、[CaddyのHTTPS設定](https://caddyserver.com/docs/quick-starts/https)。

## 6. 現在のサイトから移る前に

- 利用者は現在のサイトで「保存」を押し、必要な`.spikelab`作品を端末へ保存します。必要な通信ログ・本体CSVも別途保存します。
- 新しいサイトで「開く」から作品を読み込みます。自動保存はブラウザー内のサイト単位のデータで、移転先へ自動転送されません。ドメイン・ポート・HTTP／HTTPSの変更にも注意してください。
- 新しいサイトではSPIKEを選び直し、接続許可を確認します。旧サイトの接続は終了しておきます。
- 公開サーバーに児童の作品をアップロードする仕組みはありません。公開フォルダーへ作品・CSV・ログを置かないでください。ファイル保存先は端末側です。

同じオリジンにSBLを複数配置すると、自動保存の保存先が共有される場合があります。学校・クラスごとのデータ分離をサブフォルダー名だけで実現しようとせず、ブラウザープロファイルやホスト名を含めて運用を決めてください。

## 7. 更新と戻し方

1. 旧版の配置一式、設定、版番号、SHA-256を保管します。利用者にも授業前に作品を保存してもらいます。
2. 新版ZIPを別フォルダーへ展開し、[確認表](https://github.com/davinichi/spike-block-lab/blob/main/docs/SELF-HOSTING-CHECKLIST.md)で確認します。
3. 授業外の時間に公開フォルダーを新版一式へ切り替えます。稼働中のフォルダーへファイルを一部ずつ上書きすると、新旧ファイルが混在するため避けます。
4. 同じURLを維持し、再読み込み後の版番号、日本語／英語、作品の保存・読込、SPIKE接続を確認します。更新が残る場合は`Ctrl+Shift+R`で再読み込みします。
5. 問題があれば旧版一式へ戻します。新しいブロックを含む作品を旧版で開けるとは限らないため、更新前の作品ファイルも保持します。サーバーを戻すだけでは、各端末の自動保存内容までは戻りません。

## 8. ソースから配布ZIPを作る

Node.js 24以上とGitを用意し、リポジトリ直下で実行します。通常のビルドと配布作成にPythonは不要です。

```sh
git clone https://github.com/davinichi/spike-block-lab.git
cd spike-block-lab
npm ci --ignore-scripts
npm run package:self-host
```

`deploy/releases/`にZIPと`.sha256`が生成されます。コマンドは空の作業フォルダーへ公開用ビルドを作成してから、ライブラリー・現在のマニュアル・ライセンスも含めて梱包します。ソースの分類は変更しません。ZIP内の`BUILD-INFO.json`はビルド時の参照コミットを示し、各ファイルの厳密な照合には`SHA256SUMS`を使います。

`npm test`は既存のアプリ試験、`npm run test:self-host`は配布一式の試験です。この配布試験には、ZIPを独立した方法で検証するためPython 3が必要です。Windowsで必要な場合は`PYTHON`環境変数にPython実行ファイルのフルパスを指定します。HTML／PDFマニュアルを作り直す場合のみ、別途Python・ReportLab・日本語フォントが必要です。

GitHub Actionsの「Self-host distribution」を手動実行すると、同じ処理でZIPを作り、配布物をartifactへ保存します。GitHubへのサインインが必要な場合があります。Actionsのartifactは保存期間があるため、長期保管は上記のリポジトリ内ZIPまたは組織の保管場所を使ってください。

## 9. 利用条件と検証範囲

添付の`LICENSE.txt`と`THIRD_PARTY.md`、`www/vendor/LICENSE`などの第三者ライセンスを保持してください。独自コードは教育目的の利用ライセンスです。対象範囲・再配布・改変・免責の詳細は原文を参照してください。

配布ZIPの展開、各ファイルのハッシュ、公開用ファイルの取り込み、同梱マニュアル・ライセンス、Node補助サーバーからの日本語／英語の配信とMIME型を自動検証します。Docker／Caddy／nginxの実サーバー運用、DNS・証明書発行、学校ネットワークと実機接続は環境ごとに確認が必要で、今回の検証済み範囲には含めません。現在の公開サイトやアクセス設定を変更する資料ではありません。

### v1.4.3以降の起動ファイル

`www/`の全ファイルを一式で配置してください。`release.json`と`assets/`内の内容ハッシュ付きフォルダーも必要です。`index.html`だけを差し替えると必要なファイルが不足する場合があります。最新版の確認は起動後に行い、確認通信が失敗しても起動を止めません。更新時は新しい一式を準備して切り替え、HTMLとrelease.jsonには長期キャッシュを設定しないでください。作品データは端末のブラウザーにあり、再読み込みでは削除しません。

## 学校ごとのサンプル一覧

[サンプル管理とZIP配置の手順](SAMPLE-MANAGEMENT.md)を参照してください。登録は .spikelab、担当者へ渡す一式はZIPです。展開後、SBLの公開フォルダーのsamplesへ作品ファイルを先に、catalog.jsonを最後に配置します。SBL本体の再ビルドは不要です。アプリ更新時は学校独自のsamplesフォルダーを先にバックアップし、更新後に戻してください。

端末で適用したサンプル一覧は、サーバーを更新しても優先されます。新しい配布一覧を使う場合は「この端末の適用を解除」を押します。学校全体への反映はZIP方式のままです。
