#!/usr/bin/env node
const path = require('path')
const { spawn } = require('child_process')

function getElectronPath() {
  const electronDir = path.join(__dirname, '..', 'node_modules', 'electron')
  const pkg = require(path.join(electronDir, 'package.json'))
  const bin = pkg.bin || pkg.main
  return path.join(electronDir, typeof bin === 'object' ? bin.electron : bin)
}

const appDir = path.join(__dirname, '..')
const args = process.argv.slice(2)

const child = spawn(getElectronPath(), [appDir, ...args], {
  stdio: 'inherit',
  env: { ...process.env }
})

child.on('exit', (code) => process.exit(code ?? 0))
