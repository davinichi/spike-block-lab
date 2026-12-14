# SBL ドキュメント案内

対象：v1.6.6 ／ 更新日：2026年12月14日。旧版の資料は履歴として保持し、現行の説明は以下を参照してください。

| 目的 | 資料 |
| --- | --- |
| v1.6.6 転送・実行ボタンの色と注意 | [HTMLマニュアル追補](run-button-guide-v1.6.6.html) ／ [説明](TRANSFER-RUN-SAFETY.md) ／ [検証記録](TRANSFER-RUN-VALIDATION.md) |
| v1.6.5 実機確認結果 | [実機確認と検証記録](MOTION-STOP-VALIDATION.md)（2026年12月11日・今回の条件で正常動作） |
| v1.6.5 静止確認の追補 | [HTML](motion-stop-guide-v1.6.5.html) ／ [PDF](motion-stop-guide-v1.6.5.pdf) ／ [説明](MOTION-STOP.md) |
| 基本操作と全ブロック（v1.6.4・追補と併読） | [HTMLマニュアル](manuals/manual-v1.6.4.html) ／ [PDFマニュアル](manuals/SPIKE-Block-Lab-manual-v1.6.4.pdf) |
| 授業・作品の保護・復旧 | [授業用ガイド](CLASSROOM-GUIDE.md) |
| 改善の変遷 | [変更履歴](../CHANGELOG.md) |
| 一覧の登録・並べ替え・配布 | [サンプル管理](SAMPLE-MANAGEMENT.md) |
| マイブロックを持ち寄る | [共同制作](MYBLOCK-COLLABORATION.md) |
| 複数作品をまとめる | [作品の集約](PROJECT-MERGE.md) |
| EBLとの作品交換 | [相互読み込み](PROJECT-INTEROP.md) |
| 日本語名とPythonの対応 | [Pythonの英語名](PYTHON-NAMES.md) |
| SPIKEの名前を変更 | [本体名](HUB-NAME.md) |
| 実機で確認する項目 | [確認表](TESTING.md) |
| 学校サーバー・予備サイト・配布ファイル | [GitHub資料一覧](https://github.com/davinichi/spike-block-lab/blob/main/docs/README.md) |

学校全体への配布用機能は、依頼があるまで通常画面から隠しています。この端末への適用は利用できます。非表示は認証機能ではありません。詳細はサンプル管理の資料を参照してください。

## 配信担当者・開発者向け

- [学校サーバーでの運用](SELF-HOSTING.md) ／ [導入確認表](SELF-HOSTING-CHECKLIST.md)
- [配布ZIPと必要ファイル](../deploy/README.md)
- [予備サイトの利用・更新方針](BACKUP-SITE.md) ／ [予備サイト確認記録](BACKUP-SITE-VALIDATION.md)
- [変更候補](ROADMAP.md) ／ [過去の詳細記録](RELEASE-NOTES-ARCHIVE.md)

更新対象はChatGPT SiteとCloudflare Pagesの2か所です。旧GitHub Pagesは2026年12月14日に公開停止し、更新しません。ソース管理用GitHubリポジトリはCloudflareの自動ビルド用に継続使用します。正式運用後はCloudflareを通常サイト、ChatGPT Siteを予備サイトにする方針です。

## SBL・EBL・NBL 機能比較（2026年12月11日）

SBL 1.6.4／EBL 0.27.0／NBL 0.4.0。共通改善、機種固有の違い、アプリの実装差を区別した比較表です。[PDF](blocklab-feature-comparison-2026-12-11.pdf) ／ [HTML](blocklab-feature-comparison-2026-12-11.html) ／ [編集用Markdown](blocklab-feature-comparison-2026-12-11.md)。

## JavaScript型チェックの段階導入（2026年12月12日）

[説明](JAVASCRIPT-TYPECHECK.md) ／ [検証記録](JS-TYPECHECK-VALIDATION.md) ／ [利用者向け説明](typecheck-guide.html)。作品形式と動作は維持しています。
