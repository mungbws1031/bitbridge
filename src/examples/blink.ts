export const blinkExample = {
  name: 'Blink',
  firmwareSource: `// PA0 LED 500ms 깜빡이기
DDR_A = 0xFF;
while (true) {
  ODR_A = 0x01;
  delay(500);
  ODR_A = 0x00;
  delay(500);
}
`,
}
