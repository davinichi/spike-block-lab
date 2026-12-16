# SBL ドキュメント案内

対象：v1.6.6 ／ 更新日：2026年12月14日。旧版の資料は履歴として保持し、現行の説明は以下を参照してください。

| 目的 | 資料 |
| --- | --- |
| v1.6.6 転送・実行ボタンの色と注意 | [HTMLマニュアル追補](run-button-guide-v1.6.6.html) ／ [説明](TRANSFER-RUN-SAFETY.md) ／ [検証記録](TRANSFER-RUN-VALIDATION.md) |
| SBL・EBL・NBLの機能比較（v1.6.4時点） | [PDF比較表](blocklab-feature-comparison-2026-12-11.pdf) ／ [HTML版](blocklab-feature-comparison-2026-12-11.html) |
| v1.6.5の実機確認結果 | [実機確認と検証記録](MOTION-STOP-VALIDATION.md)（2026年12月11日・今回の条件で正常動作） |
| v1.6.5の変更・使用手順 | [静止確認の追補（HTML）](motion-stop-guide-v1.6.5.html) ／ [PDF](motion-stop-guide-v1.6.5.pdf) ／ [説明](MOTION-STOP.md) |
| 基本操作と全ブロック（v1.6.4・追補と併読） | [HTMLマニュアル](https://spike-block-lab-davinichi-preview.davinichi-9576.chatgpt.site/manual-v1.6.4.html) ／ [PDFマニュアル](https://spike-block-lab-davinichi-preview.davinichi-9576.chatgpt.site/SPIKE-Block-Lab-manual-v1.6.4.pdf) |
| 授業・作品の保護・復旧 | [授業用ガイド](https://spike-block-lab-davinichi-preview.davinichi-9576.chatgpt.site/CLASSROOM-GUIDE.md) |
| 改善の変遷 | [変更履歴](https://spike-block-lab-davinichi-preview.davinichi-9576.chatgpt.site/CHANGELOG.md) |
| 一覧の登録・並べ替え・配布 | [サンプル管理](https://spike-block-lab-davinichi-preview.davinichi-9576.chatgpt.site/SAMPLE-MANAGEMENT.md) |
| マイブロックを持ち寄る | [共同制作](https://spike-block-lab-davinichi-preview.davinichi-9576.chatgpt.site/MYBLOCK-COLLABORATION.md) |
| 複数作品をまとめる | [作品の集約](https://spike-block-lab-davinichi-preview.davinichi-9576.chatgpt.site/PROJECT-MERGE.md) |
| EBLとの作品交換 | [相互読み込み](https://spike-block-lab-davinichi-preview.davinichi-9576.chatgpt.site/PROJECT-INTEROP.md) |
| 日本語名とPythonの対応 | [Pythonの英語名](https://spike-block-lab-davinichi-preview.davinichi-9576.chatgpt.site/PYTHON-NAMES.md) |
| SPIKEの名前を変更 | [本体名](https://spike-block-lab-davinichi-preview.davinichi-9576.chatgpt.site/HUB-NAME.md) |
| 実機で確認する項目 | [確認表](https://spike-block-lab-davinichi-preview.davinichi-9576.chatgpt.site/TESTING.md) |
| 学校サーバー・予備サイト・配布ファイル | [GitHub資料一覧](https://github.com/davinichi/spike-block-lab/blob/main/docs/README.md) |

学校全体への配布用機能は、依頼があるまで通常画面から隠しています。この端末への適用は利用できます。非表示は認証機能ではありません。詳細はサンプル管理の資料を参照してください。

## JavaScript型チェックの段階導入（2026年12月12日）

保存・履歴・接続管理に開発時の型検査を追加しました。SBL 1.6.5の作品形式・動作と画面操作は維持します。今回の更新による本体への再転送は不要です。[利用者向け説明](typecheck-guide.html) ／ [型検査の手順](JAVASCRIPT-TYPECHECK.md) ／ [検証記録](JS-TYPECHECK-VALIDATION.md)。

2026年12月12日追記：型チェックで見つけられる[保存・履歴・接続の具体例](typecheck-guide.html#examples)と、[型チェックの限界](typecheck-guide.html#limits)を掲載しました。


## v1.6.7：複数スタートのモーター競合警告

[motor-conflict-guide-v1.6.7.html](motor-conflict-guide-v1.6.7.html) を参照。マイブロック内を含む同じポートの操作を転送前に確認し、別ポートの並行運転は維持します。キャンセル時は転送・実行しません。時刻や条件の厳密な解析ではないため、警告は競合の可能性を示します。
