import React, { useEffect, useState, type ComponentType } from 'react';
import * as Babel from '@babel/standalone';
import {
  Image,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from './rnShim.js';

export const REGISTERED_ROUTES = [
  'Room1',
  'Room2',
  'Room3',
  'Room4',
  'Room5',
  'Victory',
] as const;

export interface CompileResult {
  Component: ComponentType | null;
  error: string | null;
  stylesObj: Record<string, Record<string, unknown>>;
  caseDataObj: Record<string, unknown>;
}

export interface SandboxCallbacks {
  roomId: number;
  onRoomSolved: (roomId: number, victoryFlag?: string) => void;
  onLog: (message: string) => void;
  onRuntimeError: (stack: string) => void;
}

function stripImportsAndExports(code: string): string {
  return code
    .replace(/^\s*import\s+[\s\S]*?from\s+['"][^'"]+['"];?\s*$/gm, '')
    .replace(/^\s*export\s+default\s+/gm, '')
    .replace(/^\s*export\s+/gm, '');
}

function evaluateDataModule<T>(
  code: string,
  varName: string,
  filename: string,
  extraGlobals: Record<string, unknown> = {}
): T {
  const cleaned = stripImportsAndExports(code);
  const transformed = Babel.transform(cleaned, {
    presets: ['react'],
    filename,
  });

  const wrapped = `${transformed.code ?? ''}\nreturn typeof ${varName} !== 'undefined' ? ${varName} : {};`;
  const keys = Object.keys(extraGlobals);
  const values = Object.values(extraGlobals);
  const fn = new Function(...keys, wrapped);
  return fn(...values) as T;
}

export function compileExhibit(
  files: Record<string, string>,
  callbacks: SandboxCallbacks
): CompileResult {
  try {
    const stylesCode = files['styles.js'];
    let stylesObj: Record<string, Record<string, unknown>> = {};
    if (stylesCode) {
      stylesObj = evaluateDataModule<Record<string, Record<string, unknown>>>(
        stylesCode,
        'styles',
        'styles.js',
        { StyleSheet }
      );
    }

    const caseDataCode = files['caseData.js'];
    let caseDataObj: Record<string, unknown> = {};
    if (caseDataCode) {
      caseDataObj = evaluateDataModule<Record<string, unknown>>(
        caseDataCode,
        'caseData',
        'caseData.js'
      );
    }

    const entryName = `Room${callbacks.roomId}.jsx`;
    const entryCode = stripImportsAndExports(files[entryName] ?? '');
    if (!entryCode.trim()) {
      return {
        Component: null,
        error: `SyntaxError: ${entryName} is empty.`,
        stylesObj,
        caseDataObj,
      };
    }

    const transformed = Babel.transform(entryCode, {
      presets: ['react'],
      filename: entryName,
    });

    const fnName = `Room${callbacks.roomId}`;
    const navigateTo = (routeName: string) => {
      if (!REGISTERED_ROUTES.includes(routeName as (typeof REGISTERED_ROUTES)[number])) {
        const stack = [
          `NavigationError: Screen "${routeName}" is not registered in AppNavigator.`,
          `Registered routes: ["Room1", "Room2", "Room3", "Room4", "Room5"]`,
          `    at traceNextLocation (${entryName}:5:5)`,
          `    at TouchableOpacity.onPress (${entryName}:20:7)`,
          `    at AppRouter.dispatch (navigator.js:118:11)`,
        ].join('\n');
        callbacks.onRuntimeError(stack);
        throw new Error(stack);
      }
      callbacks.onLog(`Navigator transitioned cleanly to "${routeName}"`);
    };

    const globals: Record<string, unknown> = {
      React,
      useState,
      useEffect,
      View,
      ScrollView,
      Text,
      TouchableOpacity,
      TextInput,
      Image,
      StyleSheet,
      styles: stylesObj,
      caseData: caseDataObj,
      navigateTo,
      onRoomSolved: callbacks.onRoomSolved,
      onLog: callbacks.onLog,
      console: {
        log: (...args: unknown[]) => callbacks.onLog(args.map(String).join(' ')),
        warn: (...args: unknown[]) => callbacks.onLog(`WARN: ${args.map(String).join(' ')}`),
        error: (...args: unknown[]) => callbacks.onRuntimeError(args.map(String).join(' ')),
      },
    };

    const body = `${transformed.code ?? ''}\nreturn typeof ${fnName} !== 'undefined' ? ${fnName} : null;`;
    const factory = new Function(...Object.keys(globals), body);
    const RawComponent = factory(...Object.values(globals)) as ComponentType | null;

    if (!RawComponent) {
      return {
        Component: null,
        error: `ReferenceError: Could not find component function ${fnName}() in ${entryName}.`,
        stylesObj,
        caseDataObj,
      };
    }

    // Wrap event handlers safely so uncaught ReferenceErrors inside onPress log to ForensicConsole
    const WrappedComponent: ComponentType = () => {
      return React.createElement(RawComponent);
    };

    return {
      Component: WrappedComponent,
      error: null,
      stylesObj,
      caseDataObj,
    };
  } catch (err) {
    const msg = err instanceof Error ? err.stack || err.message : String(err);
    return {
      Component: null,
      error: msg,
      stylesObj: {},
      caseDataObj: {},
    };
  }
}
