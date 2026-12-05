# 出典と第三者ライセンス

## Blockly 13.4.0

https://github.com/RaspberryPiFoundation/blockly

Apache License 2.0。npmで取得し、ビルド時にJS・メディアと完全なライセンスをdist/vendorへコピーします。

## SPIKE-RT

https://github.com/spike-rt/spike-rt

対象版：v0.2.0。rt-template.cdlは公式sample/motor/motor.cdl（main確認コミット62a2824e4b513aaf65fde4670ccbc5620e1733a6）を出典とします。著作権表示とMITライセンス全文はRT-NOTICE.txtに同梱します。生成ZIPにも同梱します。

SPIKE-RT全体と依存ライブラリの再配布時には、各コンポーネントの条件（TOPPERS、Pybricksなど）も確認してください。本リポジトリはSPIKE-RTバイナリやカーネルを配布しません。

## LEGO SPIKE App 3通信仕様

https://lego.github.io/spike-prime-docs/

https://github.com/LEGO/spike-prime-docs/tree/main/examples/python

仕様を参照してJavaScriptの通信処理を実装しています。COBSの区切り・XOR、CRCの4バイトアライン、転送応答を使用します。公式Python実装そのものは同梱していません。

## EV3 Block Lab

https://github.com/davinichi/ev3-block-lab

v0.20.1の画面用CSSを引き継ぎ、SPIKEの標準Hub OS用に編集・保存・Python生成を実装しています。独自コードは Block Lab Educational Use License 1.0 により教育目的（有料の授業・研修を含む）で利用できます。アプリ自体の販売・教育以外の商用利用は別途許可が必要です。機器損傷・データ消失等の免責と、故意・重大な過失、消費者契約法が適用される場合等の例外を明記しています。全文は LICENSE.txt を参照してください。第三者ライセンスは維持します。

LEGO、SPIKE、MINDSTORMSはLEGO Groupの商標です。本アプリはLEGO Groupの提供・承認によるものではありません。

v0.3.0の分類・順序・表現は、davinichi/ev3-block-lab v0.22.0（dist/app.js、blob d5d1d3fdbdf22c1c3f9189564b95bee9ac9a623e）を参照してSPIKEの機器へ適応しました。EV3の通信・実行形式は使用しません。
