#!/usr/bin/env node
// pnpm ds-lint [경로...] [--fix] [--json] [--no-ignore] [--rule id] [--root 폴더] [--config 파일] [--suppressed]
// 실제 일은 run.ts 가 해요. 여기는 진입점뿐이라 출력을 다 쓴 뒤 종료 코드를 정해요(process.exit 은 파이프 출력을 자를 수 있어요).
import { runLintCli } from "./run.ts";

process.exitCode = runLintCli(process.argv.slice(2));
