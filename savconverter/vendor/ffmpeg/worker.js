/// <reference no-default-lib="true" />
/// <reference lib="esnext" />
/// <reference lib="webworker" />
import { CORE_URL, FFMessageType } from "./const.js";
import { ERROR_UNKNOWN_MESSAGE_TYPE, ERROR_NOT_LOADED, ERROR_IMPORT_FAILURE, } from "./errors.js";
let ffmpeg;
const load = async ({ coreURL: _coreURL, wasmURL: _wasmURL, workerURL: _workerURL, }) => {
    const first = !ffmpeg;
    try {
        if (!_coreURL)
            _coreURL = CORE_URL;
        // when web worker type is `classic`.
        importScripts(_coreURL);
    }
    catch {
        if (!_coreURL || _coreURL === CORE_URL)
            _coreURL = CORE_URL.replace('/umd/', '/esm/');
        // when web worker type is `module`.
        self.createFFmpegCore = (await import(
        /* @vite-ignore */ _coreURL)).default;
        if (!self.createFFmpegCore) {
            throw ERROR_IMPORT_FAILURE;
        }
    }
    const coreURL = _coreURL;
    const wasmURL = _wasmURL ? _wasmURL : _coreURL.replace(/.js$/g, ".wasm");
    const workerURL = _workerURL
        ? _workerURL
        : _coreURL.replace(/.js$/g, ".worker.js");
    ffmpeg = await self.createFFmpegCore({
        // Fix `Overload resolution failed.` when using multi-threaded ffmpeg-core.
        // Encoded wasmURL and workerURL in the URL as a hack to fix locateFile issue.
        mainScriptUrlOrBlob: `${coreURL}#${btoa(JSON.stringify({ wasmURL, workerURL }))}`,
    });
    ffmpeg.setLogger((data) => self.postMessage({ type: FFMessageType.LOG, data }));
    ffmpeg.setProgress((data) => self.postMessage({
        type: FFMessageType.PROGRESS,
        data,
    }));
    return first;
};
const exec = ({ args, timeout = -1 }) => {
    ffmpeg.setTimeout(timeout);
    ffmpeg.exec(...args);
    const ret = ffmpeg.ret;
    ffmpeg.reset();
    return ret;
};
const ffprobe = ({ args, timeout = -1 }) => {
    ffmpeg.setTimeout(timeout);
    ffmpeg.ffprobe(...args);
    const ret = ffmpeg.ret;
    ffmpeg.reset();
    return ret;
};
const writeFile = ({ path, data }) => {
    ffmpeg.FS.writeFile(path, data);
    return true;
};
const readFile = ({ path, encoding }) => ffmpeg.FS.readFile(path, { encoding });
// TODO: check if deletion works.
const deleteFile = ({ path }) => {
    ffmpeg.FS.unlink(path);
    return true;
};
const rename = ({ oldPath, newPath }) => {
    ffmpeg.FS.rename(oldPath, newPath);
    return true;
};
// TODO: check if creation works.
const createDir = ({ path }) => {
    ffmpeg.FS.mkdir(path);
    return true;
};
const listDir = ({ path }) => {
    const names = ffmpeg.FS.readdir(path);
    const nodes = [];
    for (const name of names) {
        const stat = ffmpeg.FS.stat(`${path}/${name}`);
        const isDir = ffmpeg.FS.isDir(stat.mode);
        nodes.push({ name, isDir });
    }
    return nodes;
};
// TODO: check if deletion works.
const deleteDir = ({ path }) => {
    ffmpeg.FS.rmdir(path);
    return true;
};
// SavConverter addition (not in ffmpeg.wasm): mount({ fsType: 'OPFS', options: { dir, files: [{ name, as }] }, mountPoint })
// makes a folder whose files are written straight into the private storage of the site (the Origin Private File System,
// with FileSystemSyncAccessHandle), not into the memory of the engine: a result of several gigabytes never has to fit
// in RAM. Each `name` seen by ffmpeg is the file `as` of the folder `dir` of that storage; it can be written, read back
// and moved around (an MP4 whose index goes to the beginning is read and written again in place).
const opfsMounts = {};
const opfsMount = async ({ dir, files }, mountPoint) => {
    const FS = ffmpeg.FS;
    const folder = await (await navigator.storage.getDirectory()).getDirectoryHandle(dir, { create: true });
    const handles = {};
    try {
        for (const { name, as } of files) {
            const h = await (await folder.getFileHandle(as, { create: true })).createSyncAccessHandle();
            handles[name] = h;
            // the first browsers with these handles answered with promises: not usable here
            if (typeof h.getSize() !== "number")
                throw new Error("OPFS handles are not synchronous");
        }
    }
    catch (e) {
        for (const h of Object.values(handles))
            try { h.close(); } catch { /* closed */ }
        throw e;
    }
    const DIR_MODE = 16895, FILE_MODE = 33206;
    const sizeOf = (node) => (node.handle ? node.handle.getSize() : 4096);
    const node_ops = {
        getattr: (node) => {
            const size = sizeOf(node), t = new Date(node.timestamp);
            return { dev: 1, ino: node.id, mode: node.mode, nlink: 1, uid: 0, gid: 0, rdev: 0, size, atime: t, mtime: t, ctime: t, blksize: 4096, blocks: Math.ceil(size / 4096) };
        },
        setattr: (node, attr) => {
            if (attr.mode !== undefined) node.mode = attr.mode;
            if (attr.timestamp !== undefined) node.timestamp = attr.timestamp;
            if (attr.size !== undefined && node.handle) node.handle.truncate(attr.size);
        },
        lookup: () => { throw new FS.ErrnoError(44); },
        mknod: () => { throw new FS.ErrnoError(63); },
        rename: () => { throw new FS.ErrnoError(63); },
        unlink: () => { throw new FS.ErrnoError(63); },
        rmdir: () => { throw new FS.ErrnoError(63); },
        readdir: (node) => [".", "..", ...Object.keys(node.contents || {})],
        symlink: () => { throw new FS.ErrnoError(63); },
    };
    const stream_ops = {
        read: (stream, buffer, offset, length, position) => {
            const h = stream.node.handle;
            if (!length || position >= h.getSize()) return 0;
            return h.read(buffer.subarray(offset, offset + length), { at: position });
        },
        write: (stream, buffer, offset, length, position) => {
            if (!length) return 0;
            try {
                return stream.node.handle.write(buffer.subarray(offset, offset + length), { at: position });
            }
            catch (e) {
                // the storage of the site is full: ffmpeg is told "No space left on device" and ends as it should
                if (e?.name === "QuotaExceededError") throw new FS.ErrnoError(51);
                throw e;
            }
        },
        llseek: (stream, offset, whence) => {
            let at = offset;
            if (whence === 1) at += stream.position;
            else if (whence === 2 && stream.node.handle) at += stream.node.handle.getSize();
            if (at < 0) throw new FS.ErrnoError(28);
            return at;
        },
    };
    const make = (parent, name, mode, handle) => {
        const node = FS.createNode(parent, name, mode, 0);
        node.mode = mode;
        node.node_ops = node_ops;
        node.stream_ops = stream_ops;
        node.timestamp = Date.now();
        if (handle) node.handle = handle;
        else node.contents = {};
        if (parent) parent.contents[name] = node;
        return node;
    };
    const type = {
        mount: () => {
            const root = make(null, "/", DIR_MODE);
            for (const [name, h] of Object.entries(handles)) make(root, name, FILE_MODE, h);
            return root;
        },
    };
    try { FS.mount(type, {}, mountPoint); }
    catch (e) {
        for (const h of Object.values(handles))
            try { h.close(); } catch { /* closed */ }
        throw e;
    }
    opfsMounts[mountPoint] = handles;
    return true;
};
/** The files of an OPFS folder written to the disk and let go (the page can then read them). */
const opfsRelease = (mountPoint) => {
    const handles = opfsMounts[mountPoint];
    if (!handles) return;
    delete opfsMounts[mountPoint];
    for (const h of Object.values(handles)) {
        try { h.flush(); } catch { /* closed */ }
        try { h.close(); } catch { /* closed */ }
    }
};
const mount = ({ fsType, options, mountPoint }) => {
    if (fsType === "OPFS")
        return opfsMount(options, mountPoint);
    const str = fsType;
    const fs = ffmpeg.FS.filesystems[str];
    if (!fs)
        return false;
    ffmpeg.FS.mount(fs, options, mountPoint);
    return true;
};
const unmount = ({ mountPoint }) => {
    try {
        ffmpeg.FS.unmount(mountPoint);
    }
    finally {
        opfsRelease(mountPoint);
    }
    return true;
};
self.onmessage = async ({ data: { id, type, data: _data }, }) => {
    const trans = [];
    let data;
    try {
        if (type !== FFMessageType.LOAD && !ffmpeg)
            throw ERROR_NOT_LOADED; // eslint-disable-line
        switch (type) {
            case FFMessageType.LOAD:
                data = await load(_data);
                break;
            case FFMessageType.EXEC:
                data = exec(_data);
                break;
            case FFMessageType.FFPROBE:
                data = ffprobe(_data);
                break;
            case FFMessageType.WRITE_FILE:
                data = writeFile(_data);
                break;
            case FFMessageType.READ_FILE:
                data = readFile(_data);
                break;
            case FFMessageType.DELETE_FILE:
                data = deleteFile(_data);
                break;
            case FFMessageType.RENAME:
                data = rename(_data);
                break;
            case FFMessageType.CREATE_DIR:
                data = createDir(_data);
                break;
            case FFMessageType.LIST_DIR:
                data = listDir(_data);
                break;
            case FFMessageType.DELETE_DIR:
                data = deleteDir(_data);
                break;
            case FFMessageType.MOUNT:
                data = await mount(_data);
                break;
            case FFMessageType.UNMOUNT:
                data = unmount(_data);
                break;
            default:
                throw ERROR_UNKNOWN_MESSAGE_TYPE;
        }
    }
    catch (e) {
        self.postMessage({
            id,
            type: FFMessageType.ERROR,
            data: e.toString(),
        });
        return;
    }
    if (data instanceof Uint8Array) {
        trans.push(data.buffer);
    }
    self.postMessage({ id, type, data }, trans);
};
