const fs = require('node:fs')
const path = require('node:path')

const originalSymlink = fs.promises.symlink.bind(fs.promises)
const originalSymlinkSync = fs.symlinkSync.bind(fs)
const originalReadlinkSync = fs.readlinkSync.bind(fs)
let lastReadlinkSource = null
let lastReadlinkTarget = null

fs.promises.symlink = async (target, link, type) => {
  if (process.platform !== 'win32' || typeof target !== 'string' || typeof link !== 'string') {
    return originalSymlink(target, link, type)
  }

  const resolvedTarget = path.isAbsolute(target)
    ? target
    : path.resolve(path.dirname(link), target)

  try {
    const targetStats = await fs.promises.stat(resolvedTarget)

    if (targetStats.isDirectory()) {
      return originalSymlink(resolvedTarget, link, 'junction')
    }

    if (targetStats.isFile()) {
      return fs.promises.copyFile(resolvedTarget, link)
    }
  } catch {
    return originalSymlink(target, link, type)
  }

  return originalSymlink(target, link, type)
}

fs.readlinkSync = (link, options) => {
  const target = originalReadlinkSync(link, options)
  lastReadlinkSource = link
  lastReadlinkTarget = target
  return target
}

fs.symlinkSync = (target, link, type) => {
  if (
    process.platform !== 'win32' ||
    typeof target !== 'string' ||
    typeof link !== 'string' ||
    target !== lastReadlinkTarget ||
    typeof lastReadlinkSource !== 'string'
  ) {
    return originalSymlinkSync(target, link, type)
  }

  const sourceTarget = path.resolve(path.dirname(lastReadlinkSource), target)
  const outputTarget = path.resolve(path.dirname(link), target)

  try {
    const targetStats = fs.statSync(sourceTarget)

    if (targetStats.isDirectory()) {
      return originalSymlinkSync(outputTarget, link, 'junction')
    }

    if (targetStats.isFile()) {
      return fs.copyFileSync(sourceTarget, link)
    }
  } catch {
    return originalSymlinkSync(target, link, type)
  }

  return originalSymlinkSync(target, link, type)
}
